import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { tokenHash } from '../server/auth.js';
import { transaction } from '../server/database.js';
import { notifyOrderPaid } from '../server/admin-inbox.js';
import { confirmPaidAppointments } from '../server/booking-payment-state.js';
import { postgresFixture } from './postgres-fixture.js';

async function fixture(t) {
  const pg = await postgresFixture();
  const dir = mkdtempSync(path.join(tmpdir(), 'nutriapp-inbox-'));
  const config = readConfig({
    DATA_DIR: dir,
    APP_URL: 'https://shop.example.test',
    OWNER_EMAIL: 'owner@example.test',
  });
  const runtime = await createApp(config, { ...(pg ? { db: pg.db } : {}), disableAutoMail: true });
  t.after(async () => {
    await runtime.db.close();
    if (pg) await pg.cleanup();
    rmSync(dir, { recursive: true, force: true });
  });
  const token = randomBytes(32).toString('hex');
  await runtime.db
    .prepare('INSERT INTO sessions VALUES(?,?)')
    .run(tokenHash(token), Date.now() + 3600000);
  const call = (method, url, body, owner = true) => {
    const req = request(runtime.app)
      [method]('/api/admin/' + url)
      .set('Origin', config.appUrl)
      .set('x-store-request', '1');
    if (owner) req.set('Cookie', 'vanina_session=' + token);
    return body === undefined ? req : req.send(body);
  };
  return { ...runtime, call };
}
function order() {
  return {
    id: randomUUID(),
    customer: JSON.stringify({ name: 'Cliente de prueba' }),
    total_cents: 500000,
  };
}
test('owner inbox enforces access, pagination, read state, deletion and webhook deduplication', async (t) => {
  const f = await fixture(t);
  await f.call('get', 'inbox', undefined, false).expect(401);
  const sale = order();
  await transaction(f.db, async () => {
    await notifyOrderPaid(f.db, sale);
    await notifyOrderPaid(f.db, sale);
  });
  let data = (await f.call('get', 'inbox').expect(200)).body;
  assert.equal(data.total, 1);
  assert.equal(data.unread, 1);
  const id = data.notifications[0].id;
  assert.deepEqual(data.notifications[0].target, { type: 'order', id: sale.id });
  await f.call('patch', 'inbox/' + id, { read: true }, false).expect(401);
  await request(f.app)
    .delete('/api/admin/inbox/' + id)
    .expect(403);
  await f.call('patch', 'inbox/' + id, { read: true }).expect(200);
  assert.equal((await f.call('get', 'inbox?filter=unread')).body.total, 0);
  await f.call('patch', 'inbox/' + id, { read: false }).expect(200);
  assert.equal((await f.call('get', 'inbox?summary=true')).body.unread, 1);
  await f.call('delete', 'inbox/' + id).expect(204);
  await transaction(f.db, () => notifyOrderPaid(f.db, sale));
  assert.equal((await f.call('get', 'inbox')).body.total, 0);
  assert.equal(
    (await f.db.prepare('SELECT message FROM admin_inbox WHERE id=?').get(id)).message,
    '',
  );
  await f.call('patch', 'inbox/' + id, { read: true }).expect(404);
  for (let i = 0; i < 23; i++) await transaction(f.db, () => notifyOrderPaid(f.db, order()));
  data = (await f.call('get', 'inbox?page=2')).body;
  assert.equal(data.notifications.length, 3);
  assert.equal(data.total, 23);
  await f.call('post', 'inbox/read-all', {}).expect(200);
  assert.equal((await f.call('get', 'inbox?summary=true')).body.unread, 0);
  await assert.rejects(
    transaction(f.db, async () => {
      await notifyOrderPaid(f.db, order());
      throw new Error('rollback');
    }),
  );
  assert.equal((await f.call('get', 'inbox')).body.total, 23);
});
test('only payment confirmation notifies a new appointment and its target ignores the agenda date range', async (t) => {
  const f = await fixture(t),
    pack = randomUUID(),
    appointment = randomUUID();
  const starts = Date.now() + 120 * 86400000;
  await f.db
    .prepare(
      'INSERT INTO booking_packages(id,token_hash,request_key,service_id,service,customer,created,payment_status) VALUES(?,?,?,?,?,?,?,?)',
    )
    .run(
      pack,
      tokenHash('private-test'),
      randomUUID(),
      randomUUID(),
      JSON.stringify({ name: 'Consulta', duration: 30, sessions: 1 }),
      JSON.stringify({ name: 'Paciente', email: 'patient@example.test', phone: '1111111111' }),
      Date.now(),
      'pending',
    );
  await f.db
    .prepare(
      "INSERT INTO appointments(id,package_id,starts,ends,created,status) VALUES(?,?,?,?,?,'pending_payment')",
    )
    .run(appointment, pack, starts, starts + 1800000, Date.now());
  assert.equal((await f.call('get', 'inbox')).body.total, 0);
  await transaction(f.db, async () => {
    await f.db.prepare("UPDATE booking_packages SET payment_status='paid' WHERE id=?").run(pack);
    await confirmPaidAppointments(f.db, pack);
    await confirmPaidAppointments(f.db, pack);
  });
  const data = (await f.call('get', 'inbox')).body;
  assert.equal(data.total, 1);
  assert.equal(data.notifications[0].kind, 'confirmed');
  assert.equal(data.notifications[0].target.id, appointment);
  const target = await f.call('get', 'bookings?id=' + appointment).expect(200);
  assert.equal(target.body.appointments[0].id, appointment);
  await f.call('get', 'bookings?id=' + appointment, undefined, false).expect(401);
  await f.call('delete', 'inbox/' + data.notifications[0].id).expect(204);
  assert.equal(
    (await f.db.prepare('SELECT status FROM appointments WHERE id=?').get(appointment)).status,
    'confirmed',
  );
});
