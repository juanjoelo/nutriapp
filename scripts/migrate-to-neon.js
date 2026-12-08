// One-time recovery from the verified pre-Supabase backup, never from demo transactions.
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  chmodSync,
  copyFileSync,
} from 'node:fs';
import { parseEnv } from 'node:util';
import { randomBytes, createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { importPlan, insertPlan } from './migrate-local-to-supabase.js';
import {
  createPostgresPool,
  postgresConnection,
  assertRestrictedDatabaseRole,
} from '../server/connection.js';
import { readConfig } from '../server/config.js';
import { createStorage } from '../server/storage.js';

const source = 'data/private-backups/cloud-import-2026-10-20T15-29-37-288Z';
const staging = '.env.neon-cloudinary.local';
const runtimePath = '.env.neon-runtime.local';
const databaseOnly = process.argv.includes('--database-only');
const db = new DatabaseSync(path.join(source, 'store.sqlite'), { readOnly: true });
let pool,
  runtimeDb,
  stage = 'backup';
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex');
try {
  if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
    throw new Error('Backup integrity failed');
  const plan = importPlan(db);
  console.log(
    JSON.stringify({
      source,
      counts: Object.fromEntries(Object.entries(plan.rows).map(([k, v]) => [k, v.length])),
      photos: plan.photos.length,
      applied: false,
    }),
  );
  if (process.argv.includes('--apply') || databaseOnly) {
    stage = 'configuration';
    const localText = readFileSync('.env', 'utf8');
    const settings = { ...parseEnv(localText), ...parseEnv(readFileSync(staging, 'utf8')) };
    const adminUrl = new URL(settings.NEON_DATABASE_URL);
    if (
      !adminUrl.hostname.endsWith('.neon.tech') ||
      adminUrl.hostname.includes('-pooler.') ||
      adminUrl.hostname !== settings.NEON_EXPECTED_HOST ||
      !adminUrl.password
    )
      throw new Error('Explicit Neon direct target required');
    const config = readConfig({
      ...settings,
      DATABASE_PROVIDER: 'neon',
      DATABASE_URL: adminUrl.toString(),
      DATABASE_CA_CERT: '',
      STORAGE_PROVIDER: databaseOnly ? 'local' : 'cloudinary',
    });
    const storage = createStorage(config);
    stage = 'photos';
    for (const name of databaseOnly ? [] : plan.photos) {
      const bytes = readFileSync(path.join(source, 'uploads', name));
      if (!(await storage.has('/uploads/' + name))) await storage.put(name, bytes);
      const response = await fetch(storage.publicUrl(name), { signal: AbortSignal.timeout(20000) });
      if (!response.ok || hash(Buffer.from(await response.arrayBuffer())) !== hash(bytes))
        throw new Error('Photo verification failed');
    }
    stage = 'database migrations';
    pool = createPostgresPool(config);
    for (const name of [
      '001_store.sql',
      '002_bookings_payments.sql',
      '003_consultation_payments.sql',
      '004_security.sql',
      '005_admin_inbox.sql',
      '006_shipping_account.sql',
    ]) {
      // Neon does not have Supabase's Data API roles. PUBLIC is still revoked and RLS retained.
      const sql = readFileSync(
        new URL('../supabase/migrations/' + name, import.meta.url),
        'utf8',
      ).replaceAll('FROM PUBLIC, anon, authenticated;', 'FROM PUBLIC;');
      await pool.query(sql);
    }
    stage = 'data import';
    const client = await pool.connect();
    try {
      await insertPlan(client, plan, 'neon-recovery-' + hash(JSON.stringify(plan)));
    } finally {
      client.release();
    }
    stage = 'restricted role';
    await pool.query(
      readFileSync(new URL('../supabase/runtime-role.sql', import.meta.url), 'utf8'),
    );
    let runtimeUrl;
    if (existsSync(runtimePath))
      runtimeUrl = new URL(parseEnv(readFileSync(runtimePath, 'utf8')).DATABASE_URL);
    else {
      runtimeUrl = new URL(adminUrl);
      runtimeUrl.username = 'nutriapp_runtime';
      runtimeUrl.password = randomBytes(48).toString('hex');
      writeFileSync(runtimePath, 'DATABASE_URL=' + JSON.stringify(runtimeUrl.toString()) + '\n', {
        mode: 0o600,
        flag: 'wx',
      });
    }
    if (
      runtimeUrl.hostname !== adminUrl.hostname ||
      runtimeUrl.pathname !== adminUrl.pathname ||
      runtimeUrl.username !== 'nutriapp_runtime' ||
      !/^[a-f0-9]{96}$/.test(runtimeUrl.password)
    )
      throw new Error('Runtime target mismatch');
    await pool.query("ALTER ROLE nutriapp_runtime LOGIN PASSWORD '" + runtimeUrl.password + "'");
    runtimeDb = postgresConnection(
      createPostgresPool({ ...config, database: { provider: 'neon', url: runtimeUrl.toString() } }),
    );
    await assertRestrictedDatabaseRole(runtimeDb);
    await runtimeDb.prepare('SELECT id FROM products LIMIT 1').all();
    const permissions = await runtimeDb
      .prepare(
        "SELECT has_table_privilege(current_user,'nutriapp.products','TRUNCATE') AS truncate, has_schema_privilege(current_user,'public','CREATE') AS create_public",
      )
      .get();
    if (Object.values(permissions).some(Boolean)) throw new Error('Unexpected runtime permissions');
    if (databaseOnly) {
      console.log(
        JSON.stringify({
          databaseImported: true,
          runtimeRestricted: true,
          photosPending: true,
          localConfigured: false,
          productionPublished: false,
        }),
      );
    } else {
      stage = 'local configuration';
      const backupDirectory =
        'data/private-backups/before-neon-' + new Date().toISOString().replace(/[:.]/g, '-');
      mkdirSync(backupDirectory, { recursive: true, mode: 0o700 });
      copyFileSync('.env', path.join(backupDirectory, 'nutriapp.env'));
      const updates = {
        DATABASE_PROVIDER: 'neon',
        DATABASE_URL: runtimeUrl.toString(),
        DATABASE_CA_CERT: '',
        STORAGE_PROVIDER: 'cloudinary',
        CLOUDINARY_CLOUD_NAME: settings.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: settings.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: settings.CLOUDINARY_API_SECRET,
        CLOUDINARY_FOLDER: config.storage.folder,
      };
      let next = localText;
      for (const [key, value] of Object.entries(updates)) {
        const pattern = new RegExp('^' + key + '=.*$', 'm'),
          line = key + '=' + JSON.stringify(value);
        next = pattern.test(next)
          ? next.replace(pattern, () => line)
          : next.trimEnd() + '\n' + line + '\n';
      }
      writeFileSync('.env', next, { mode: 0o600 });
      chmodSync('.env', 0o600);
      console.log(
        JSON.stringify({
          applied: true,
          photosVerified: plan.photos.length,
          runtimeRestricted: true,
          localConfigured: true,
          productionPublished: false,
        }),
      );
    }
  }
} catch (error) {
  console.error(
    JSON.stringify({
      failedAt: stage,
      code: /^[A-Z0-9]{5}$/.test(error.code || '') ? error.code : undefined,
      secretsPrinted: false,
    }),
  );
  process.exitCode = 1;
} finally {
  db.close();
  if (runtimeDb) await runtimeDb.close();
  if (pool) await pool.end();
}
