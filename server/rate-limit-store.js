import { createHmac } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';

// No background polling. Each protected request performs one atomic upsert.
// Expired rows are cleaned on traffic at most once per five minutes per instance.
export class DatabaseRateLimitStore {
  constructor(db, secret, prefix, clock = Date.now) {
    if (!secret || secret.length < 32) throw new Error('Missing rate-limit secret');
    this.db = db;
    this.secret = secret;
    this.prefix = prefix;
    this.clock = clock;
    this.nextCleanup = 0;
    this.localKeys = false;
  }
  init({ windowMs }) {
    this.windowMs = windowMs;
  }
  hash(key) {
    return createHmac('sha256', this.secret)
      .update(this.prefix + ':' + key)
      .digest('hex');
  }
  async increment(key) {
    const now = this.clock();
    if (now >= this.nextCleanup) {
      this.nextCleanup = now + 300000;
      await this.db
        .prepare(
          'DELETE FROM rate_limits WHERE key IN (SELECT key FROM rate_limits WHERE expires<=? ORDER BY expires LIMIT 500)',
        )
        .run(now);
    }
    const row = await this.db
      .prepare(
        `
      INSERT INTO rate_limits(key,hits,expires) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET
        hits=CASE WHEN rate_limits.expires<=? THEN 1 ELSE rate_limits.hits+1 END,
        expires=CASE WHEN rate_limits.expires<=? THEN excluded.expires ELSE rate_limits.expires END
      RETURNING hits,expires
    `,
      )
      .get(this.hash(key), now + this.windowMs, now, now);
    return { totalHits: Number(row.hits), resetTime: new Date(Number(row.expires)) };
  }
  async decrement(key) {
    await this.db
      .prepare('UPDATE rate_limits SET hits=CASE WHEN hits>0 THEN hits-1 ELSE 0 END WHERE key=?')
      .run(this.hash(key));
  }
  async resetKey(key) {
    await this.db.prepare('DELETE FROM rate_limits WHERE key=?').run(this.hash(key));
  }
}

export function persistentRateLimit(db, config, prefix, options) {
  const middleware = rateLimit({
    ...options,
    store: new DatabaseRateLimitStore(db, config.rateLimitSecret, prefix),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    passOnStoreError: false,
  });
  return (req, res, next) =>
    middleware(req, res, (error) => {
      if (!error) return next();
      // Never fall back to memory when the shared database is unavailable.
      const unavailable = new Error(
        'No pudimos verificar el acceso. Intentá nuevamente en unos minutos.',
      );
      unavailable.status = 503;
      next(unavailable);
    });
}
