import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readConfig } from '../server/config.js';
import { bookingMarket } from '../server/booking-market.js';

const req = (headers = {}, address = '127.0.0.1') => ({
  get: (key) => headers[key],
  socket: { remoteAddress: address },
});

test('Vercel determines the payment currency and provider from its own country header', () => {
  const config = readConfig({
    NODE_ENV: 'production',
    VERCEL: '1',
    APP_URL: 'https://nutriapp.example.test',
  });
  for (const [country, currency, provider] of [
    ['AR', 'ARS', 'mercadopago'],
    ['UY', 'UYU', 'prex'],
    ['US', 'USD', 'paypal'],
    ['ES', 'USD', 'paypal'],
  ]) {
    assert.deepEqual(
      bookingMarket(req({ 'x-vercel-ip-country': country, 'cf-ipcountry': 'AR' }), config),
      { country, currency, provider, source: 'edge' },
    );
  }
  for (const country of [undefined, '', 'XX', 'T1', 'ar', 'AR,UY', 'ARG']) {
    assert.equal(bookingMarket(req({ 'x-vercel-ip-country': country }), config).country, null);
  }
});

test('local preview uses AR without trusting visitor headers or enabling inspection payments', () => {
  const config = readConfig({ APP_URL: 'http://localhost:5173' });
  for (const address of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) {
    assert.deepEqual(bookingMarket(req({ 'x-vercel-ip-country': 'UY' }, address), config), {
      country: 'AR',
      currency: 'ARS',
      provider: 'mercadopago',
      source: 'local',
    });
  }
  assert.equal(bookingMarket(req({}, '203.0.113.1'), config).country, null);
  assert.equal(bookingMarket(req(), config, true).source, 'inspection');
  assert.equal(
    bookingMarket(
      req({ 'x-vercel-ip-country': 'AR' }),
      readConfig({
        APP_URL: 'https://shop.example.test',
      }),
    ).country,
    null,
  );
  assert.equal(
    bookingMarket(req(), readConfig({ NODE_ENV: 'production', APP_URL: 'https://localhost' }), true)
      .country,
    null,
  );
  assert.equal(
    bookingMarket(
      req({ 'x-vercel-ip-country': 'UY' }),
      readConfig({
        VERCEL: '1',
        NODE_ENV: 'development',
        APP_URL: 'http://localhost:3000',
      }),
    ).country,
    null,
  );
});

test('authenticated Cloudflare detection takes priority over the local preview market', () => {
  const key = 'fixture-country-edge-key-32-characters';
  const config = readConfig({ COUNTRY_EDGE_KEY: key });
  assert.equal(bookingMarket(req({ 'cf-ipcountry': 'UY' }), config).country, 'AR');
  assert.equal(
    bookingMarket(
      req({
        'cf-ipcountry': 'UY',
        'x-nutriapp-edge-key': key,
      }),
      config,
    ).currency,
    'UYU',
  );
});
