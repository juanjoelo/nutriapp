import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { tokenHash } from '../server/auth.js';
import { createShippingConnection } from '../server/shipping-connection.js';
import { postgresFixture } from './postgres-fixture.js';

async function fixture(t) {
  const pg = await postgresFixture(),
    dir = mkdtempSync(path.join(tmpdir(), 'nutriapp-shipping-'));
  const config = readConfig({
    DATA_DIR: dir,
    APP_URL: 'https://shop.example.test',
    OWNER_EMAIL: 'owner@example.test',
    SHIPPING_ENCRYPTION_KEY: randomBytes(32).toString('hex'),
  });
  const calls = [],
    provider = { fail: false, wrongCustomer: false };
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: !provider.fail,
      json: async () =>
        url.endsWith('/token')
          ? { token: 'test-only-token' }
          : {
              customerId: provider.wrongCustomer ? '99999' : JSON.parse(options.body).customerId,
              rates: [{ deliveredType: 'D', price: 4200, productName: 'Paq.ar test' }],
              validTo: new Date(Date.now() + 600000).toISOString(),
            },
    };
  };
  const runtime = await createApp(config, {
    ...(pg ? { db: pg.db } : {}),
    correoFetch: fetcher,
    disableAutoMail: true,
  });
  t.after(async () => {
    await runtime.db.close();
    if (pg) await pg.cleanup();
    rmSync(dir, { recursive: true, force: true });
  });
  const token = randomBytes(32).toString('hex');
  await runtime.db
    .prepare('INSERT INTO sessions VALUES(?,?)')
    .run(tokenHash(token), Date.now() + 600000);
  const call = (method, body, owner = true) => {
    const req = request(runtime.app)
      [method]('/api/admin/shipping/connection')
      .set('Origin', config.appUrl)
      .set('x-store-request', '1');
    if (owner) req.set('Cookie', 'vanina_session=' + token);
    return body ? req.send(body) : req;
  };
  const input = {
    user: 'api-test-user',
    password: 'private-api-test-password',
    customerId: '0123456789',
    environment: 'production',
    expectedUpdated: 0,
  };
  return { ...runtime, config, call, input, calls, provider, fetcher };
}
test('shipping credentials are owner-only, encrypted, validated and used by new instances', async (t) => {
  const f = await fixture(t);
  await f.call('get', null, false).expect(401);
  await f.call('put', f.input, false).expect(401);
  await request(f.app).put('/api/admin/shipping/connection').send(f.input).expect(403);
  const saved = (await f.call('put', f.input).expect(200)).body;
  assert.equal(saved.connected, true);
  assert.equal(saved.checkoutReady, true);
  assert.equal(f.calls.length, 2);
  const row = await f.db.prepare('SELECT * FROM shipping_account WHERE id=1').get();
  assert.ok(row.encrypted);
  assert.ok(!JSON.stringify(row).includes(f.input.password));
  assert.ok(!JSON.stringify(saved).includes(f.input.password));
  assert.ok(!JSON.stringify((await f.call('get')).body).includes(f.input.user));
  const live = createShippingConnection(f.db, { ...f.config, production: true }, f.fetcher);
  const quote = await live.quote('5000', { weight: 400, height: 8, width: 10, length: 12 });
  assert.equal(quote.cents, 420000);
  const rateBody = JSON.parse(f.calls.at(-1).options.body);
  assert.equal(rateBody.customerId, f.input.customerId);
  assert.equal(rateBody.postalCodeOrigin, '5881');
  assert.equal(rateBody.postalCodeDestination, '5000');
  f.provider.fail = true;
  await f
    .call('put', { ...f.input, password: 'replacement', expectedUpdated: saved.updated })
    .expect(409);
  assert.equal(
    (await f.db.prepare('SELECT * FROM shipping_account WHERE id=1').get()).encrypted,
    row.encrypted,
  );
  f.provider.fail = false;
  f.provider.wrongCustomer = true;
  await f.call('put', { ...f.input, expectedUpdated: saved.updated }).expect(409);
  f.provider.wrongCustomer = false;
  await f.call('delete').expect(200);
  await f.call('put', { ...f.input, expectedUpdated: saved.updated }).expect(409);
  const withLegacy = createShippingConnection(
    f.db,
    {
      ...f.config,
      correo: { ...f.config.correo, user: 'legacy', password: 'legacy', customer: '123' },
    },
    f.fetcher,
  );
  await assert.rejects(() => withLegacy.quote('5000', {}), /desconectado/);
  assert.equal((await f.call('get')).body.connected, false);
});
test('test connections cannot quote live shipping, and tampered cipher or changed owner fails closed', async (t) => {
  const f = await fixture(t);
  await f.call('put', { ...f.input, environment: 'test' }).expect(200);
  const live = createShippingConnection(f.db, { ...f.config, production: true }, f.fetcher);
  await assert.rejects(() => live.quote('5000', {}), /reales todavía/);
  const other = createShippingConnection(
    f.db,
    { ...f.config, ownerEmail: 'other@example.test' },
    f.fetcher,
  );
  assert.equal((await other.status()).connected, false);
  await assert.rejects(() => other.quote('5000', {}), /desconectado/);
  await f.db.prepare("UPDATE shipping_account SET encrypted='invalid' WHERE id=1").run();
  assert.equal((await live.status()).connected, false);
  await assert.rejects(() => live.quote('5000', {}), /revisarse/);
});
