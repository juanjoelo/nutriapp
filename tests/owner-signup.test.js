import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { postgresFixture } from './postgres-fixture.js';

async function fixture(t, failMail = false) {
  const pg = await postgresFixture();
  const dir = mkdtempSync(path.join(tmpdir(), 'nutriapp-signup-'));
  const config = readConfig({
    DATA_DIR: dir,
    APP_URL: 'https://shop.example.test',
    OWNER_EMAIL: 'owner@example.test',
  });
  const messages = [];
  const runtime = await createApp(config, {
    ...(pg ? { db: pg.db } : {}),
    disableAutoMail: true,
    authRateLimit: 100,
    mail: {
      async send(message) {
        if (failMail) throw new Error('private-provider-error');
        messages.push(message);
      },
    },
  });
  t.after(async () => {
    await runtime.db.close();
    if (pg) await pg.cleanup();
    rmSync(dir, { recursive: true, force: true });
  });
  const call = (route, body) =>
    request(runtime.app)
      .post('/api/auth/' + route)
      .set('Origin', config.appUrl)
      .set('x-store-request', '1')
      .send(body);
  const start = async () => {
    const result = await call('signup/code', { email: config.ownerEmail }).expect(200);
    return {
      email: config.ownerEmail,
      challenge: result.body.challenge,
      code: messages.at(-1).text.match(/es: (\d{6})/)[1],
      password: 'a-strong-test-password',
    };
  };
  return { ...runtime, config, messages, call, start };
}
test('signup verifies only owner email, consumes code once and opens a private session atomically', async (t) => {
  const f = await fixture(t);
  const other = await f.call('signup/code', { email: 'other@example.test' }).expect(200);
  assert.equal(f.messages.length, 0);
  const body = await f.start();
  assert.equal(f.messages.length, 1);
  assert.equal(f.messages[0].to, f.config.ownerEmail);
  await f
    .call('signup/verify', {
      ...body,
      email: 'other@example.test',
      challenge: other.body.challenge,
    })
    .expect(400);
  await f.call('signup/verify', { ...body, challenge: '0'.repeat(64) }).expect(400);
  const result = await f.call('signup/verify', body).expect(200);
  assert.equal(result.body.email, f.config.ownerEmail);
  const cookie = result.headers['set-cookie'][0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  await request(f.app).get('/api/auth/session').set('Cookie', cookie.split(';')[0]).expect(200);
  await f.call('signup/verify', body).expect(400);
  await f.call('signup/code', { email: f.config.ownerEmail }).expect(200);
  assert.equal(f.messages.length, 1);
  await f.call('login', { email: f.config.ownerEmail, password: body.password }).expect(200);
  assert.equal((await f.db.prepare('SELECT count(*) AS n FROM resets').get()).n, 0);
});
test('resending invalidates earlier signup codes, expired codes fail and requests are bounded', async (t) => {
  const f = await fixture(t);
  const previous = await f.start(),
    latest = await f.start();
  await f.call('signup/verify', previous).expect(400);
  await f.db.prepare('UPDATE resets SET expires=?').run(Date.now() - 1);
  await f.call('signup/verify', latest).expect(400);
  await f.start();
  await f.call('signup/code', { email: f.config.ownerEmail }).expect(429);
  assert.equal((await f.db.prepare('SELECT * FROM owner WHERE id=1').get()).password_hash, null);
});
test('signup attempts are bounded across challenges and mail failure does not leave a usable code', async (t) => {
  const f = await fixture(t);
  const body = await f.start();
  const wrong = body.code === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) await f.call('signup/verify', { ...body, code: wrong }).expect(400);
  await f.call('signup/verify', body).expect(429);
  const g = await fixture(t, true);
  const result = await g.call('signup/code', { email: g.config.ownerEmail }).expect(503);
  assert.doesNotMatch(JSON.stringify(result.body), /private-provider-error/);
  assert.equal((await g.db.prepare('SELECT count(*) AS n FROM resets').get()).n, 0);
  await request(g.app)
    .post('/api/auth/signup/code')
    .send({ email: g.config.ownerEmail })
    .expect(403);
});
