import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { readConfig } from '../server/config.js';
import { createPostgresPool } from '../server/connection.js';
let pool;
try {
  const config = readConfig({
    ...process.env,
    ...(existsSync('.env.migrations.local')
      ? parseEnv(readFileSync('.env.migrations.local', 'utf8'))
      : {}),
  });
  if (config.database.provider !== 'supabase') throw new Error('Supabase provider required');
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
  const runtimeRole = await pool.query("SELECT 1 FROM pg_roles WHERE rolname='nutriapp_runtime'");
  if (runtimeRole.rowCount)
    await pool.query(
      readFileSync(new URL('../supabase/runtime-role.sql', import.meta.url), 'utf8'),
    );
  console.log(
    'Esquema privado de Nutriapp preparado en Supabase. Configurá el bucket de fotos según docs/SUPABASE.md.',
  );
} catch {
  console.error(
    'No se pudo preparar Supabase. Revisá DATABASE_PROVIDER, DATABASE_URL, certificado TLS y permisos del proyecto.',
  );
  process.exitCode = 1;
} finally {
  if (pool) await pool.end();
}
