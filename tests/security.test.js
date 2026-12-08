import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import express from 'express';
import { DatabaseRateLimitStore, persistentRateLimit } from '../server/rate-limit-store.js';
import { sqliteConnection, assertRestrictedDatabaseRole } from '../server/connection.js';
import { openDatabase } from '../server/database.js';
import { postgresFixture } from './postgres-fixture.js';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { contentSecurityPolicy, browserSecurityHeaders } from '../server/security-headers.js';

const secret = 'b'.repeat(64);
async function fixture(t) {
  const pg = await postgresFixture();
  const directory = mkdtempSync(path.join(tmpdir(), 'nutriapp-security-'));
  const open = pg ? pg.reopen : () => sqliteConnection(openDatabase(directory));
  const db = pg?.db || open();
  const other = open();
  t.after(async () => {
    await db.close();
    await other.close();
    if (pg) await pg.cleanup();
    rmSync(directory, { recursive: true, force: true });
  });
  return { db, other };
}

test('durable counters are atomic across connections, expire, survive new stores and separate scopes', async (t) => {
  const { db, other } = await fixture(t);
  let now = 1000000;
  const a = new DatabaseRateLimitStore(db, secret, 'auth', () => now);
  const b = new DatabaseRateLimitStore(other, secret, 'auth', () => now);
  a.init({ windowMs: 1000 });
  b.init({ windowMs: 1000 });
  const hits = await Promise.all(
    Array.from({ length: 30 }, (_, i) => (i % 2 ? a : b).increment('203.0.113.8')),
  );
  assert.deepEqual(
    hits.map((h) => h.totalHits).sort((x, y) => x - y),
    Array.from({ length: 30 }, (_, i) => i + 1),
  );
  assert.ok(hits.every((h) => h.resetTime.getTime() === now + 1000));
  const restarted = new DatabaseRateLimitStore(other, secret, 'auth', () => now);
  restarted.init({ windowMs: 1000 });
  assert.equal((await restarted.increment('203.0.113.8')).totalHits, 31);
  const separate = new DatabaseRateLimitStore(db, secret, 'booking', () => now);
  separate.init({ windowMs: 1000 });
  assert.equal((await separate.increment('203.0.113.8')).totalHits, 1);
  const stored = await db.prepare('SELECT key FROM rate_limits').all();
  assert.ok(stored.every((row) => /^[a-f0-9]{64}$/.test(row.key)));
  now += 1001;
  assert.equal((await b.increment('203.0.113.8')).totalHits, 1);
});

test('login limit spans application instances, does not restrict catalog reads, and keeps origin checks', async (t) => {
  const { db, other } = await fixture(t);
  const config = readConfig({
    APP_URL: 'https://shop.example.test',
    OWNER_EMAIL: 'owner@example.test',
    RATE_LIMIT_SECRET: secret,
    NODE_ENV: 'production',
  });
  const one = await createApp(config, { db, disableAutoMail: true, authRateLimit: 2 });
  const two = await createApp(config, { db: other, disableAutoMail: true, authRateLimit: 2 });
  const login = (app) =>
    request(app)
      .post('/api/auth/login')
      .set('Origin', config.appUrl)
      .set('x-store-request', '1')
      .send({ email: 'other@example.test', password: 'incorrect-password' });
  await request(one.app).post('/api/auth/login').send({}).expect(403);
  await login(one.app).expect(401);
  await login(two.app).expect(401);
  const denied = await login(one.app).expect(429);
  assert.ok(Number(denied.headers['retry-after']) > 0);
  await request(two.app).get('/api/products').expect(200);
  await request(two.app).get('/api/admin/orders').expect(401);
});

test('protected operations fail closed when the counter database is unavailable', async () => {
  const app = express();
  app.use(
    persistentRateLimit(
      {
        prepare() {
          throw new Error('private database details');
        },
      },
      { rateLimitSecret: secret },
      'auth',
      { windowMs: 1000, limit: 2 },
    ),
  );
  app.get('/', (_req, res) => res.send('must not run'));
  app.use((err, _req, res, _next) => res.status(err.status).json({ error: err.message }));
  const response = await request(app).get('/').expect(503);
  assert.doesNotMatch(response.text, /private database|must not run/);
});

test('Vercel covers HTML routes with the same CSP and browser protections as Express', () => {
  const config = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const headers = Object.fromEntries(
    config.headers.find((h) => h.source === '/(.*)').headers.map((h) => [h.key, h.value]),
  );
  assert.equal(
    headers['Content-Security-Policy'],
    contentSecurityPolicy('https://res.cloudinary.com'),
  );
  for (const [name, value] of Object.entries(browserSecurityHeaders))
    assert.equal(headers[name], value);
  assert.match(headers['Content-Security-Policy'], /frame-ancestors 'none'/);
  assert.match(headers['Content-Security-Policy'], /script-src 'self';/);
  assert.doesNotMatch(headers['Content-Security-Policy'], /unsafe-eval/);
});

test(
  'runtime role permits business DML but rejects DDL, grants, truncation and migration writes',
  {
    skip: !process.env.TEST_POSTGRES_URL,
  },
  async (t) => {
    const { db } = await fixture(t);
    await assertRestrictedDatabaseRole(db);
    await db.prepare("INSERT INTO owner(id,email) VALUES(1,'test@example.test')").run();
    assert.equal((await db.prepare('SELECT count(*) AS n FROM owner').get()).n, 1);
    for (const sql of [
      'CREATE TABLE forbidden(id integer)',
      'ALTER TABLE owner ADD COLUMN forbidden text',
      'DROP TABLE products',
      'TRUNCATE owner',
      "INSERT INTO store_migrations VALUES('forbidden')",
      'CREATE ROLE forbidden_role',
    ])
      await assert.rejects(db.exec(sql), (error) => error.code === '42501');
    assert.equal((await db.prepare('SELECT count(*) AS n FROM owner').get()).n, 1);
  },
);
