import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase } from '../server/database.js';
import { importPlan, insertPlan } from '../scripts/migrate-local-to-supabase.js';
import { postgresFixture } from './postgres-fixture.js';

function local(t) {
  const dir = mkdtempSync(path.join(tmpdir(), 'nutriapp-import-'));
  const db = openDatabase(dir);
  t.after(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const product = {
    id: 'real-product',
    name: 'Aceite de coco',
    description: 'Producto real',
    category: 'Almacén',
    price_cents: 490000,
    image: '/uploads/12345678-1234-1234-1234-123456789012.webp',
    weight: 200,
    height: 10,
    width: 7,
    length: 10,
    active: 1,
    updated: 1792492800000,
    gallery: '[]',
  };
  db.prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    ...Object.values(product),
  );
  db.prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
    ...Object.values({ ...product, id: 'demo', name: 'Prueba · Granola' }),
  );
  return db;
}
test('cloud import retains actual catalog/settings and excludes demo sales, sessions and outboxes', (t) => {
  const db = local(t);
  const plan = importPlan(db);
  assert.deepEqual(
    plan.rows.products.map((p) => p.id),
    ['real-product'],
  );
  assert.equal(plan.photos.length, 1);
  for (const table of [
    'orders',
    'booking_packages',
    'appointments',
    'consultation_payments',
    'sessions',
    'resets',
    'owner',
    'booking_notifications',
  ])
    assert.equal(table in plan.rows, false);
  db.prepare('INSERT INTO merchandising VALUES(?,?,?)').run(
    'combo',
    'combo',
    '{"products":["demo"]}',
  );
  assert.throws(() => importPlan(db), /demo products/);
});
test(
  'cloud import is atomic, idempotent and refuses overwriting a populated destination',
  {
    skip: !process.env.TEST_POSTGRES_URL,
  },
  async (t) => {
    const db = local(t);
    const plan = importPlan(db);
    const pg = await postgresFixture();
    t.after(async () => {
      await pg.db.close();
      await pg.cleanup();
    });
    const invalid = structuredClone(plan);
    invalid.rows.booking_services.push({ id: 'broken', data: null });
    await assert.rejects(insertPlan(pg.importClient, invalid, 'broken'));
    assert.equal((await pg.db.prepare('SELECT count(*) AS n FROM products').get()).n, 0);
    assert.equal(await insertPlan(pg.importClient, plan, 'good'), true);
    assert.equal(await insertPlan(pg.importClient, plan, 'good'), false);
    await assert.rejects(insertPlan(pg.importClient, plan, 'different'), /will not overwrite/);
    assert.equal((await pg.db.prepare('SELECT count(*) AS n FROM products').get()).n, 1);
  },
);

test(
  'PostgreSQL prevents concurrent email delivery across API instances and releases the lock',
  {
    skip: !process.env.TEST_POSTGRES_URL,
  },
  async (t) => {
    const pg = await postgresFixture();
    const second = pg.reopen();
    t.after(async () => {
      await pg.db.close();
      await second.close();
      await pg.cleanup();
    });
    let release, entered;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const inside = new Promise((resolve) => {
      entered = resolve;
    });
    const first = pg.db.withNotificationLock(async () => {
      entered();
      await gate;
    });
    await inside;
    let called = false;
    await second.withNotificationLock(async () => {
      called = true;
    });
    assert.equal(called, false);
    release();
    await first;
    await assert.rejects(
      second.withNotificationLock(async () => {
        throw new Error('mail failure');
      }),
      /mail failure/,
    );
    await pg.db.withNotificationLock(async () => {
      called = true;
    });
    assert.equal(called, true);
  },
);
