import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readConfig } from '../server/config.js';
import { connectDatabase } from '../server/connection.js';

// Read-only diagnostic. Always resolve Nutriapp's .env, never a sibling project's.
const root = fileURLToPath(new URL('../', import.meta.url));
const envPath = path.join(root, '.env');
const local = existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')) : {};
const env = { ...local, ...process.env };
const present = (name) => Boolean(env[name]?.trim());
const validKey = (name) => /^[a-f0-9]{64}$/i.test(env[name] || '');
const report = {
  scope: 'Local configuration and saved database records; not a live provider verification',
  local: {
    https: env.APP_URL?.startsWith('https://') || false,
    paymentEncryption: validKey('PAYMENT_ENCRYPTION_KEY'),
    shippingEncryption: validKey('SHIPPING_ENCRYPTION_KEY'),
    mercadoPagoApp: present('MP_CLIENT_ID') && present('MP_CLIENT_SECRET'),
    mercadoPagoWebhook: present('MP_WEBHOOK_SECRET'),
    mercadoPagoLive: env.MP_LIVE_MODE === 'true',
    correoEnvironmentCredentials: [
      'CORREO_API_USER',
      'CORREO_API_PASSWORD',
      'CORREO_CUSTOMER_ID',
    ].every(present),
    emailCredentials: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'].every(present),
  },
};
let db;
try {
  // Do not initialize/migrate/seed the database just to check configuration.
  const config = readConfig({
    ...env,
    DATA_DIR: path.resolve(root, env.DATA_DIR || 'data'),
    DATABASE_CA_CERT: env.DATABASE_CA_CERT ? path.resolve(root, env.DATABASE_CA_CERT) : undefined,
  });
  if (config.database.provider !== 'supabase') {
    report.database = {
      inspected: false,
      reason: 'Only the existing Supabase database is inspected',
    };
  } else {
    db = await connectDatabase(config);
    const mp = await db
      .prepare('SELECT count(*) AS n FROM payment_accounts WHERE owner_email=?')
      .get(config.ownerEmail);
    const paypal = await db
      .prepare('SELECT count(*) AS n FROM paypal_accounts WHERE owner_email=?')
      .get(config.ownerEmail);
    const shipping = await db
      .prepare(
        'SELECT count(*) AS n FROM shipping_account WHERE owner_email=? AND encrypted IS NOT NULL',
      )
      .get(config.ownerEmail);
    const row = await db
      .prepare('SELECT data FROM international_payment_settings WHERE id=1')
      .get();
    const prex = row ? JSON.parse(row.data) : {};
    report.database = {
      inspected: true,
      mercadoPagoAccountSaved: Number(mp.n) > 0,
      paypalAccountSaved: Number(paypal.n) > 0,
      correoAccountSaved: Number(shipping.n) > 0,
      prexEnabled: Boolean(prex.enabled),
      prexHolderPresent: Boolean(prex.holder),
      prexAccountPresent: Boolean(prex.account),
    };
  }
  console.log(JSON.stringify(report, null, 2));
} catch {
  console.error('Integration check failed. Private connection details withheld; no changes made.');
  process.exitCode = 1;
} finally {
  if (db) await db.close();
}
