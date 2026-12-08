import { fileURLToPath } from 'node:url';
import { readConfig } from './config.js';

export function vercelConfig(env) {
  if (
    !['supabase', 'neon'].includes(env.DATABASE_PROVIDER) ||
    !['supabase', 'cloudinary'].includes(env.STORAGE_PROVIDER)
  )
    throw new Error('Vercel requires cloud database and storage');
  if (!env.DATABASE_URL || !env.OWNER_EMAIL) throw new Error('Missing Vercel server configuration');
  if (!/^[a-f0-9]{64}$/i.test(env.RATE_LIMIT_SECRET || ''))
    throw new Error('Missing persistent rate-limit secret');
  const databaseUrl = new URL(env.DATABASE_URL);
  if (databaseUrl.hostname.endsWith('.pooler.supabase.com') && databaseUrl.port === '6543')
    throw new Error('Use Supabase Session pooler, not Transaction pooler');
  // Only use Vercel's deployment metadata, never an untrusted request Host header.
  const appUrl = env.APP_URL || (env.VERCEL_URL ? 'https://' + env.VERCEL_URL : '');
  if (!appUrl.startsWith('https://')) throw new Error('Vercel requires an HTTPS APP_URL');
  return readConfig({
    ...env,
    NODE_ENV: 'production',
    APP_URL: appUrl,
    DATABASE_CA_CERT:
      env.DATABASE_PROVIDER === 'neon'
        ? undefined
        : env.DATABASE_CA_CERT ||
          fileURLToPath(new URL('./certificates/supabase-ca.crt', import.meta.url)),
    TRUST_PROXY_HOPS: '1',
  });
}

// Cache the initialization promise so concurrent cold-start requests share one pool.
// Rejected initialization is retried on the next request instead of poisoning the instance.
export function createVercelHandler({ initialize, waitUntil, env = () => process.env }) {
  let ready;
  let lastRetry = 0;
  return async (req, res) => {
    try {
      if (!ready) {
        ready = Promise.resolve()
          .then(() => initialize(vercelConfig(env())))
          .catch((error) => {
            ready = undefined;
            throw error;
          });
      }
      const runtime = await ready;
      res.once('finish', () => {
        const mutation = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
        if (!mutation && Date.now() - lastRetry < 300000) return;
        lastRetry = Date.now();
        // No interval on a serverless instance. Retry on traffic, at most every five
        // minutes per warm instance for reads; writes trigger delivery immediately.
        waitUntil(
          runtime.notifications.drain().catch(() => {
            console.error('Notification retry remains pending');
          }),
        );
      });
      return runtime.app(req, res);
    } catch {
      console.error('Nutriapp cloud initialization unavailable');
      res.setHeader('Cache-Control', 'no-store');
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'La tienda no está disponible temporalmente.' }));
    }
  };
}
