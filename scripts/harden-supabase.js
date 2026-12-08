// Explicit maintenance operation. Never imported by the web application.
// Secrets stay in ignored .env.* files and never appear in terminal output.
import { readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { randomBytes } from 'node:crypto';
import { readConfig } from '../server/config.js';
import {
  createPostgresPool,
  postgresConnection,
  assertRestrictedDatabaseRole,
} from '../server/connection.js';

const role = 'nutriapp_runtime';
const adminPath = '.env.migrations.local';
const runtimePath = '.env.security-runtime.local';
let adminPool,
  runtimeDb,
  stage = 'preflight';
try {
  if (!process.argv.includes('--apply')) throw new Error('Explicit --apply required');
  const localText = readFileSync('.env', 'utf8');
  const local = parseEnv(localText);
  if (new URL(local.SUPABASE_URL).hostname !== 'bfjhrrldsrrzcijflrzq.supabase.co')
    throw new Error('Unexpected project');
  const adminEnv = existsSync(adminPath) ? parseEnv(readFileSync(adminPath, 'utf8')) : local;
  const adminUrl = new URL(adminEnv.DATABASE_URL);
  if (
    !['postgres', 'postgres.bfjhrrldsrrzcijflrzq'].includes(decodeURIComponent(adminUrl.username))
  )
    throw new Error('Expected migration credential');
  if (!existsSync(adminPath))
    writeFileSync(
      adminPath,
      '# Administrative migration connection; never used by the web runtime.\nDATABASE_URL=' +
        JSON.stringify(adminEnv.DATABASE_URL) +
        '\n',
      { mode: 0o600, flag: 'wx' },
    );
  chmodSync(adminPath, 0o600);
  let runtime;
  if (existsSync(runtimePath)) runtime = parseEnv(readFileSync(runtimePath, 'utf8'));
  else {
    const url = new URL(adminUrl);
    url.username = adminUrl.hostname.endsWith('.pooler.supabase.com')
      ? role + '.bfjhrrldsrrzcijflrzq'
      : role;
    url.password = randomBytes(48).toString('hex');
    runtime = { DATABASE_URL: url.toString(), RATE_LIMIT_SECRET: randomBytes(32).toString('hex') };
    writeFileSync(
      runtimePath,
      Object.entries(runtime)
        .map(([k, v]) => k + '=' + JSON.stringify(v))
        .join('\n') + '\n',
      { mode: 0o600, flag: 'wx' },
    );
  }
  chmodSync(runtimePath, 0o600);
  const runtimeUrl = new URL(runtime.DATABASE_URL);
  if (
    !decodeURIComponent(runtimeUrl.username).startsWith(role) ||
    runtimeUrl.hostname !== adminUrl.hostname ||
    !/^[a-f0-9]{96}$/.test(runtimeUrl.password) ||
    !/^[a-f0-9]{64}$/.test(runtime.RATE_LIMIT_SECRET)
  )
    throw new Error('Invalid runtime configuration');
  const config = readConfig({
    ...local,
    DATABASE_URL: adminUrl.toString(),
    DATABASE_CA_CERT: './server/certificates/supabase-ca.crt',
  });
  adminPool = createPostgresPool(config);
  stage = 'security migration';
  await adminPool.query(
    readFileSync(new URL('../supabase/migrations/004_security.sql', import.meta.url), 'utf8'),
  );
  stage = 'restricted role';
  await adminPool.query(
    readFileSync(
      new URL('../supabase/migrations/006_shipping_account.sql', import.meta.url),
      'utf8',
    ),
  );
  await adminPool.query(
    readFileSync(new URL('../supabase/migrations/005_admin_inbox.sql', import.meta.url), 'utf8'),
  );
  await adminPool.query(
    readFileSync(new URL('../supabase/runtime-role.sql', import.meta.url), 'utf8'),
  );
  stage = 'runtime password';
  // Password is generated hex only; never interpolated from user input or printed.
  await adminPool.query("ALTER ROLE nutriapp_runtime LOGIN PASSWORD '" + runtimeUrl.password + "'");
  stage = 'restricted connection verification';
  runtimeDb = postgresConnection(
    createPostgresPool({
      ...config,
      database: {
        ...config.database,
        url: runtime.DATABASE_URL,
      },
    }),
  );
  await assertRestrictedDatabaseRole(runtimeDb);
  await runtimeDb.prepare('SELECT id FROM store_migrations WHERE id=?').get('security-v1');
  await runtimeDb.prepare('SELECT count(*) AS n FROM products').get();
  const permissions = await runtimeDb
    .prepare(
      `
    SELECT has_table_privilege(current_user,'nutriapp.products','SELECT,INSERT,UPDATE,DELETE') AS business_access,
      has_table_privilege(current_user,'nutriapp.products','TRUNCATE') AS can_truncate,
      has_schema_privilege(current_user,'public','CREATE') AS can_create_public,
      has_table_privilege(current_user,
        (SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='auth' AND c.relname='users'),'SELECT') AS can_read_auth_users
  `,
    )
    .get();
  if (
    !permissions.business_access ||
    permissions.can_truncate ||
    permissions.can_create_public ||
    permissions.can_read_auth_users
  )
    throw new Error('Unexpected privileges');
  stage = 'local runtime configuration';
  let updated = localText;
  for (const [name, value] of Object.entries(runtime)) {
    const pattern = new RegExp('^' + name + '=.*$', 'm');
    const line = name + '=' + JSON.stringify(value);
    updated = pattern.test(updated)
      ? updated.replace(pattern, line)
      : updated.trimEnd() + '\n' + line + '\n';
  }
  writeFileSync('.env', updated, { mode: 0o600 });
  chmodSync('.env', 0o600);
  console.log(
    JSON.stringify({
      migration: 'security-v1',
      runtimeRole: role,
      restrictedConnection: true,
      permissions,
      localRuntimeUpdated: true,
    }),
  );
} catch (error) {
  console.error('Security provisioning failed at: ' + stage + '. No credentials printed.');
  if (/^[A-Z0-9]{5}$/.test(error.code || '')) console.error('Database error code: ' + error.code);
  if (/^\d+$/.test(error.position || '')) console.error('SQL position: ' + error.position);
  for (const term of ['bypassrls', 'superuser', 'create role', 'schema', 'membership'])
    if (error.message?.toLowerCase().includes(term)) console.error('Permission category: ' + term);
  // This fixed SQL file contains no credentials; never print password/connection errors.
  if (stage === 'restricted role' && error.code === '42501') console.error(error.message);
  process.exitCode = 1;
} finally {
  if (runtimeDb) await runtimeDb.close();
  if (adminPool) await adminPool.end();
}
