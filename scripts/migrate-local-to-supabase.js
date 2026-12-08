// Explicit one-time import from the local inspection environment.
// Demo transactions, login sessions and notification queues never become real cloud records.
import { DatabaseSync, backup } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { readConfig } from '../server/config.js';
import { createPostgresPool } from '../server/connection.js';

const project = 'bfjhrrldsrrzcijflrzq';
const tables = [
  'products',
  'merchandising',
  'merchandising_archived',
  'merchandising_history',
  'booking_settings',
  'booking_services',
  'booking_blocks',
];
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export function importPlan(db) {
  const rows = Object.fromEntries(
    tables.map((table) => [table, db.prepare(`SELECT * FROM ${table}`).all()]),
  );
  rows.products = rows.products.filter((p) => !/^Prueba\s*·/i.test(p.name));
  // Never activate a combo that refers to a demo product omitted from this import.
  const demos = new Set(
    db
      .prepare('SELECT id,name FROM products')
      .all()
      .filter((p) => /^Prueba\s*·/i.test(p.name))
      .map((p) => p.id),
  );
  for (const table of ['merchandising', 'merchandising_history']) {
    if (rows[table].some((row) => [...demos].some((id) => row.data.includes(id))))
      throw new Error('Configuration references demo products; review before importing');
  }
  const photos = new Set();
  for (const product of rows.products) {
    for (const ref of [product.image, ...JSON.parse(product.gallery)]) {
      if (!/^\/uploads\/[a-f0-9-]{36}\.webp$/.test(ref))
        throw new Error('Unexpected product photo');
      photos.add(path.basename(ref));
    }
  }
  return { rows, photos: [...photos].sort() };
}
export async function insertPlan(client, plan, marker) {
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(5881,4174)');
    if (
      (await client.query('SELECT id FROM nutriapp.store_migrations WHERE id=$1', [marker]))
        .rowCount
    ) {
      await client.query('ROLLBACK');
      return false;
    }
    for (const table of tables) {
      if (Number((await client.query(`SELECT count(*) AS n FROM nutriapp.${table}`)).rows[0].n))
        throw new Error('Destination contains data; import will not overwrite it');
    }
    for (const table of tables) {
      for (const row of plan.rows[table]) {
        const columns = Object.keys(row);
        if (!columns.every((name) => /^[a-z_]+$/.test(name))) throw new Error('Invalid column');
        await client.query(
          `INSERT INTO nutriapp.${table} (${columns.join(',')}) VALUES (${columns.map((_, i) => '$' + (i + 1)).join(',')})`,
          Object.values(row),
        );
      }
      const imported = (await client.query(`SELECT * FROM nutriapp.${table}`)).rows;
      const canonical = (values) =>
        JSON.stringify(
          values
            .map((row) =>
              Object.fromEntries(
                Object.keys(row)
                  .sort()
                  .map((key) => [key, row[key]]),
              ),
            )
            .sort((a, b) => String(a.id).localeCompare(String(b.id))),
        );
      if (canonical(imported) !== canonical(plan.rows[table]))
        throw new Error('Import verification failed');
    }
    await client.query('INSERT INTO nutriapp.store_migrations(id) VALUES($1)', [marker]);
    await client.query('COMMIT');
    return true;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
async function main() {
  const source = path.resolve('data/inspection-review');
  const db = new DatabaseSync(path.join(source, 'store.sqlite'), { readOnly: true });
  let pool;
  try {
    const plan = importPlan(db);
    const counts = Object.fromEntries(tables.map((table) => [table, plan.rows[table].length]));
    console.log(
      JSON.stringify({
        source: 'inspection-review',
        planned: counts,
        photos: plan.photos.length,
        excluded: [
          'demo products',
          'orders',
          'appointments',
          'packages',
          'payments',
          'sessions',
          'notification queues',
          'inspection owner',
        ],
      }),
    );
    if (!process.argv.includes('--apply') && !process.argv.includes('--storage')) return;
    const config = readConfig();
    const url = new URL(config.database.url);
    if (
      config.storage.url !== `https://${project}.supabase.co` ||
      !(
        url.hostname === `db.${project}.supabase.co` ||
        (url.hostname.endsWith('.pooler.supabase.com') &&
          decodeURIComponent(url.username) === `postgres.${project}`)
      )
    )
      throw new Error('Wrong destination project');
    const backupDir = path.resolve(
      'data/private-backups',
      'cloud-import-' + new Date().toISOString().replace(/[:.]/g, '-'),
    );
    mkdirSync(backupDir, { recursive: true, mode: 0o700 });
    await backup(db, path.join(backupDir, 'store.sqlite'));
    cpSync(path.join(source, 'uploads'), path.join(backupDir, 'uploads'), { recursive: true });
    cpSync('.env', path.join(backupDir, 'nutriapp.env'));
    writeFileSync(
      path.join(backupDir, 'plan.json'),
      JSON.stringify({ counts, photos: plan.photos }, null, 2),
      { mode: 0o600 },
    );
    const client = createClient(config.storage.url, config.storage.key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(15000) }),
      },
    });
    const { data: buckets, error: listError } = await client.storage.listBuckets();
    if (listError) throw new Error('Storage credentials rejected');
    const existing = buckets.find((b) => b.id === config.storage.bucket);
    if (!existing) {
      const { error } = await client.storage.createBucket(config.storage.bucket, {
        public: true,
        allowedMimeTypes: ['image/webp'],
        fileSizeLimit: 5 * 1024 * 1024,
      });
      if (error) throw new Error('Bucket creation failed');
    } else if (
      !existing.public ||
      existing.file_size_limit !== 5 * 1024 * 1024 ||
      existing.allowed_mime_types?.join(',') !== 'image/webp'
    ) {
      throw new Error('Existing bucket settings differ; review required');
    }
    const bucket = client.storage.from(config.storage.bucket);
    for (const photo of plan.photos) {
      const content = readFileSync(path.join(source, 'uploads', photo));
      const { data: exists, error: existsError } = await bucket.exists(photo);
      const lookupStatus = Number(existsError?.status || existsError?.originalError?.status);
      if (existsError && ![400, 404].includes(lookupStatus)) throw new Error('Photo lookup failed');
      if (!exists) {
        const { error } = await bucket.upload(photo, content, {
          contentType: 'image/webp',
          upsert: false,
        });
        if (error) throw new Error('Photo upload failed');
      }
      const { data, error } = await bucket.download(photo);
      if (error || digest(Buffer.from(await data.arrayBuffer())) !== digest(content))
        throw new Error('Photo checksum mismatch');
    }
    console.log(
      JSON.stringify({
        backup: path.relative(process.cwd(), backupDir),
        verifiedCloudPhotos: plan.photos.length,
      }),
    );
    if (!process.argv.includes('--apply')) return;
    pool = createPostgresPool(config);
    for (const name of [
      '001_store.sql',
      '002_bookings_payments.sql',
      '003_consultation_payments.sql',
      '004_security.sql',
      '005_admin_inbox.sql',
      '006_shipping_account.sql',
    ])
      await pool.query(
        readFileSync(new URL('../supabase/migrations/' + name, import.meta.url), 'utf8'),
      );
    const connection = await pool.connect();
    try {
      const imported = await insertPlan(
        connection,
        plan,
        'local-import-' + digest(JSON.stringify(plan)),
      );
      console.log(
        JSON.stringify({ databaseImported: imported, alreadyImported: !imported, counts }),
      );
    } finally {
      connection.release();
    }
  } finally {
    db.close();
    if (pool) await pool.end();
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    // Never include connection URLs, provider responses or patient records in logs.
    const known =
      /^(Storage credentials rejected|Bucket creation failed|Existing bucket settings differ; review required|Photo lookup failed|Photo upload failed|Photo checksum mismatch|Wrong destination project)$/;
    console.error(
      'Import stopped. No local data deleted. ' +
        (known.test(error.message)
          ? error.message
          : error.code || error.name || 'IMPORT_CHECK_FAILED'),
    );
    process.exitCode = 1;
  });
}
