import { timingSafeEqual } from 'node:crypto';

// A trusted edge must overwrite BOTH headers. A visitor-controlled country header is ignored.
export function suggestedCountry(req, config) {
  // Vercel injects this header at its edge. Never trust it on a standalone server
  // or in local development, where a visitor could supply the header themselves.
  if (config.geo?.vercel) return validCountry(req.get('x-vercel-ip-country'));
  const expected = config.geo?.edgeKey || '',
    supplied = req.get('x-nutriapp-edge-key') || '';
  if (
    expected.length < 32 ||
    Buffer.byteLength(expected) !== Buffer.byteLength(supplied) ||
    !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))
  )
    return null;
  return validCountry(req.get('cf-ipcountry'));
}

function validCountry(country) {
  return /^[A-Z]{2}$/.test(country || '') && !['XX', 'T1'].includes(country) ? country : null;
}
