import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { vercelConfig, createVercelHandler } from '../server/vercel-runtime.js';

const env = {
  DATABASE_PROVIDER: 'supabase',
  STORAGE_PROVIDER: 'supabase',
  DATABASE_URL: 'postgresql://postgres:fixture@localhost:5432/postgres',
  SUPABASE_URL: 'https://storage.example.test',
  SUPABASE_SECRET_KEY: 'sb_secret_fixture_not_real',
  OWNER_EMAIL: 'owner@example.test',
  APP_URL: 'https://nutriapp.example.test',
  RATE_LIMIT_SECRET: 'a'.repeat(64),
};
test('Vercel refuses local persistence, missing credentials, insecure URLs and transaction pooling', () => {
  assert.throws(() => vercelConfig({}), /cloud database/);
  assert.throws(() => vercelConfig({ ...env, SUPABASE_SECRET_KEY: '' }), /configuration/);
  assert.throws(() => vercelConfig({ ...env, APP_URL: 'http://localhost:5173' }), /HTTPS/);
  assert.throws(
    () =>
      vercelConfig({
        ...env,
        DATABASE_URL: 'postgres://x:y@aws-0-example.pooler.supabase.com:6543/postgres',
      }),
    /Session pooler/,
  );
  const config = vercelConfig({ ...env, VERCEL: '1' });
  assert.equal(config.production, true);
  assert.equal(config.geo.vercel, true);
  assert.equal(config.geo.localCountry, null);
  assert.ok(config.database.ca.endsWith('/server/certificates/supabase-ca.crt'));
});
test('Vercel shares initialization, preserves route/body and extends notification work beyond response', async () => {
  let starts = 0,
    deliveries = 0;
  const tasks = [];
  const app = express();
  app.use(express.json());
  app.post('/api/example', (req, res) => res.json({ value: req.body.value }));
  app.get('/uploads/example.webp', (_req, res) =>
    res.redirect('https://storage.example.test/photo'),
  );
  const handler = createVercelHandler({
    env: () => env,
    waitUntil: (task) => tasks.push(task),
    initialize: async () => {
      starts++;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return {
        app,
        notifications: {
          async drain() {
            deliveries++;
          },
        },
      };
    },
  });
  const [one, two] = await Promise.all([
    request(handler).post('/api/example').send({ value: 'uno' }),
    request(handler).post('/api/example').send({ value: 'dos' }),
  ]);
  assert.equal(starts, 1);
  assert.equal(one.body.value, 'uno');
  assert.equal(two.body.value, 'dos');
  await Promise.all(tasks);
  assert.equal(deliveries, 2);
  await request(handler).get('/uploads/example.webp').expect(302);
  assert.equal(deliveries, 2);
});
test('Vercel hides initialization errors and retries after a transient failure', async () => {
  let attempts = 0;
  const handler = createVercelHandler({
    env: () => env,
    waitUntil: () => {},
    initialize: async () => {
      if (++attempts === 1) throw new Error('private-connection-detail');
      return {
        app: (_req, res) => res.end('ready'),
        notifications: { async drain() {} },
      };
    },
  });
  const failed = await request(handler).get('/api/health').expect(503);
  assert.equal(failed.text.includes('private-connection-detail'), false);
  assert.equal(failed.headers['cache-control'], 'no-store');
  await request(handler).get('/api/health').expect(200, 'ready');
});
