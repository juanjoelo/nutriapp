import { createHash } from 'node:crypto';
import path from 'node:path';

const filenamePattern = /^[a-f0-9-]{36}\.webp$/;
// Only the backend holds the signing key. Products retain their /uploads/UUID.webp URLs.
export function createCloudinaryStorage(config, request = fetch) {
  const base = `https://api.cloudinary.com/v1_1/${config.cloudName}`;
  const publicId = (name) => config.folder + '/' + name.slice(0, -5);
  return {
    async put(name, buffer) {
      if (!filenamePattern.test(name)) throw new Error('Invalid image name');
      const params = {
        asset_folder: config.folder,
        overwrite: 'false',
        public_id: publicId(name),
        timestamp: String(Math.floor(Date.now() / 1000)),
      };
      const signature = createHash('sha256')
        .update(
          Object.keys(params)
            .sort()
            .map((key) => `${key}=${params[key]}`)
            .join('&') + config.apiSecret,
        )
        .digest('hex');
      const body = new FormData();
      for (const [key, value] of Object.entries(params)) body.set(key, value);
      body.set('api_key', config.apiKey);
      body.set('signature', signature);
      body.set('file', new Blob([buffer], { type: 'image/webp' }), name);
      const response = await request(base + '/image/upload', {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error('Storage upload unavailable');
      const result = await response.json();
      if (result.existing || result.public_id !== publicId(name) || result.format !== 'webp')
        throw new Error('Storage upload was not accepted');
    },
    async has(ref) {
      const name = path.basename(ref);
      if (!filenamePattern.test(name)) return false;
      const response = await request(
        base + '/resources/image/upload/' + encodeURIComponent(publicId(name)),
        {
          headers: {
            Authorization:
              'Basic ' + Buffer.from(config.apiKey + ':' + config.apiSecret).toString('base64'),
          },
          signal: AbortSignal.timeout(15000),
        },
      );
      if (response.status === 404) return false;
      if (!response.ok) throw new Error('Storage verification unavailable');
      const result = await response.json();
      return result.public_id === publicId(name) && result.format === 'webp';
    },
    publicUrl(name) {
      if (!filenamePattern.test(name)) return null;
      return `https://res.cloudinary.com/${config.cloudName}/image/upload/${publicId(name)}.webp`;
    },
  };
}
