import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { postgresConnection } from '../server/connection.js';
export async function postgresFixture() {
  if (!process.env.TEST_POSTGRES_URL) return null;
  const url = new URL(process.env.TEST_POSTGRES_URL);
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '55439')
    throw new Error('Postgres tests require the isolated local port 55439');
  const admin = new Pool({ connectionString: url.toString(), max: 1 });
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  const role = schema + '_runtime';
  const migration = readFileSync(
    new URL('../supabase/migrations/001_store.sql', import.meta.url),
    'utf8',
  ).replaceAll('nutriapp', schema);
  await admin.query(migration);
  await admin.query(
    readFileSync(
      new URL('../supabase/migrations/006_shipping_account.sql', import.meta.url),
      'utf8',
    ).replaceAll('nutriapp', schema),
  );
  await admin.query(
    readFileSync(
      new URL('../supabase/migrations/002_bookings_payments.sql', import.meta.url),
      'utf8',
    ).replaceAll('nutriapp', schema),
  );
  function open() {
    return postgresConnection(
      new Pool({
        connectionString: (() => {
          const runtime = new URL(url);
          runtime.username = role;
          return runtime.toString();
        })(),
        options: '-c search_path=' + schema + ',pg_catalog',
        max: 3,
      }),
    );
  }
  await admin.query(
    readFileSync(
      new URL('../supabase/migrations/003_consultation_payments.sql', import.meta.url),
      'utf8',
    ).replaceAll('nutriapp', schema),
  );
  await admin.query(
    readFileSync(
      new URL('../supabase/migrations/004_security.sql', import.meta.url),
      'utf8',
    ).replaceAll('nutriapp', schema),
  );
  await admin.query(
    readFileSync(
      new URL('../supabase/migrations/005_admin_inbox.sql', import.meta.url),
      'utf8',
    ).replaceAll('nutriapp', schema),
  );
  await admin.query(
    readFileSync(new URL('../supabase/runtime-role.sql', import.meta.url), 'utf8').replaceAll(
      'nutriapp',
      schema,
    ),
  );
  await admin.query('ALTER ROLE ' + role + ' LOGIN');
  return {
    db: open(),
    importClient: {
      query: (sql, values) => admin.query(sql.replaceAll('nutriapp.', schema + '.'), values),
    },
    reopen: open,
    async adminExec(sql) {
      try {
        await admin.query('BEGIN');
        await admin.query('SET LOCAL search_path=' + schema + ',pg_catalog');
        await admin.query(sql);
        await admin.query('COMMIT');
      } catch (error) {
        await admin.query('ROLLBACK');
        throw error;
      }
    },
    async cleanup() {
      await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      await admin.query('DROP ROLE ' + role);
      await admin.end();
    },
  };
}
