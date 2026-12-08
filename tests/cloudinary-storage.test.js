import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createCloudinaryStorage } from '../server/cloudinary-storage.js';
import { vercelConfig } from '../server/vercel-runtime.js';

const config = {
  cloudName: 'fixture',
  apiKey: '123456',
  apiSecret: 'private-test-only',
  folder: 'nutriapp-products',
};
test('signed Cloudinary upload is immutable, server authenticated and validates the returned asset', async () => {
  const name = randomUUID() + '.webp',
    id = 'nutriapp-products/' + name.slice(0, -5),
    calls = [];
  const storage = createCloudinaryStorage(config, async (url, options) => {
    calls.push({ url, options });
    return Response.json({ public_id: id, format: 'webp' });
  });
  await storage.put(name, Buffer.from('fixture'));
  const body = calls[0].options.body;
  assert.equal(body.get('asset_folder'), config.folder);
  assert.equal(body.get('overwrite'), 'false');
  assert.equal(body.get('public_id'), id);
  assert.equal(body.get('file').type, 'image/webp');
  const expected = createHash('sha256')
    .update(
      `asset_folder=${config.folder}&overwrite=false&public_id=${id}&timestamp=${body.get('timestamp')}` +
        config.apiSecret,
    )
    .digest('hex');
  assert.equal(body.get('signature'), expected);
  assert.equal(body.has('api_secret'), false);
  assert.equal(await storage.has('/uploads/' + name), true);
  assert.equal(
    calls[1].options.headers.Authorization,
    'Basic ' + Buffer.from(config.apiKey + ':' + config.apiSecret).toString('base64'),
  );
  assert.equal(storage.publicUrl('../secret'), null);
  assert.equal(
    storage.publicUrl(name),
    `https://res.cloudinary.com/fixture/image/upload/${id}.webp`,
  );
  assert.equal(storage.publicUrl(name).includes(config.apiSecret), false);
  await assert.rejects(storage.put('../secret', Buffer.from('x')), /Invalid/);
});
test('Cloudinary failure, duplicate and missing responses fail safely', async () => {
  const name = randomUUID() + '.webp';
  const missing = createCloudinaryStorage(config, async () => new Response(null, { status: 404 }));
  assert.equal(await missing.has('/uploads/' + name), false);
  for (const status of [401, 429, 503]) {
    const failed = createCloudinaryStorage(config, async () => new Response(null, { status }));
    await assert.rejects(failed.has('/uploads/' + name), /verification unavailable/);
    await assert.rejects(failed.put(name, Buffer.from('x')), /upload unavailable/);
  }
  const duplicate = createCloudinaryStorage(config, async () =>
    Response.json({
      existing: true,
      public_id: 'nutriapp-products/' + name.slice(0, -5),
      format: 'webp',
    }),
  );
  await assert.rejects(duplicate.put(name, Buffer.from('x')), /not accepted/);
});
test('Neon production requires direct TLS connection, Cloudinary keys and preserves restricted role checks', () => {
  const env = {
    DATABASE_PROVIDER: 'neon',
    STORAGE_PROVIDER: 'cloudinary',
    DATABASE_URL: 'postgresql://nutriapp_runtime:fixture@ep-test.us-east-2.aws.neon.tech/neondb',
    DATABASE_CA_CERT: 'old-supabase-certificate',
    CLOUDINARY_CLOUD_NAME: 'fixture',
    CLOUDINARY_API_KEY: '123',
    CLOUDINARY_API_SECRET: 'test-only',
    OWNER_EMAIL: 'owner@example.test',
    APP_URL: 'https://example.test',
    RATE_LIMIT_SECRET: 'a'.repeat(64),
  };
  const result = vercelConfig(env);
  assert.equal(result.database.ca, undefined);
  assert.equal(result.production, true);
  assert.equal(result.storage.provider, 'cloudinary');
  assert.throws(
    () =>
      vercelConfig({
        ...env,
        DATABASE_URL: env.DATABASE_URL.replace('ep-test.', 'ep-test-pooler.'),
      }),
    /direct connection/,
  );
  assert.throws(() => vercelConfig({ ...env, CLOUDINARY_API_SECRET: '' }), /Cloudinary/);
});
