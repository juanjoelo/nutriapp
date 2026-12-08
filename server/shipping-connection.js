import { Router } from 'express';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { transaction } from './database.js';
import { assert } from './errors.js';
import { createCorreo } from './integrations/correo.js';

export function createShippingConnection(db, config, fetcher = fetch, inspection = false) {
  inspection = inspection && !config.production;
  const configured = () =>
    /^[a-f0-9]{64}$/i.test(config.correo.encryptionKey || '') &&
    (!config.production || config.appUrl.startsWith('https://'));
  const key = () => {
    assert(configured(), 503, 'Falta preparar el cifrado del servidor para conectar Correo.');
    return Buffer.from(config.correo.encryptionKey, 'hex');
  };
  const aad = () => Buffer.from('nutriapp:correo:' + config.ownerEmail);
  function seal(value) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', key(), iv);
    cipher.setAAD(aad());
    const data = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map((v) => v.toString('base64url')).join('.');
  }
  function unseal(encrypted) {
    const [iv, tag, data] = encrypted.split('.').map((v) => Buffer.from(v, 'base64url'));
    const cipher = createDecipheriv('aes-256-gcm', key(), iv);
    cipher.setAAD(aad());
    cipher.setAuthTag(tag);
    return JSON.parse(Buffer.concat([cipher.update(data), cipher.final()]).toString());
  }
  const stored = () => db.prepare('SELECT * FROM shipping_account WHERE id=1').get();
  const providerConfig = (value) => ({
    ...config,
    correo: {
      ...config.correo,
      user: value.user,
      password: value.password,
      customer: value.customerId,
      production: value.environment === 'production',
      base:
        value.environment === 'production'
          ? 'https://api.correoargentino.com.ar/micorreo/v1'
          : 'https://apitest.correoargentino.com.ar/micorreo/v1',
    },
  });
  async function credentials() {
    const row = await stored();
    if (!row) return config;
    assert(
      row.owner_email === config.ownerEmail && row.encrypted,
      503,
      'Correo Argentino está desconectado. Contactanos para consultar el envío.',
    );
    try {
      return providerConfig(unseal(row.encrypted));
    } catch {
      assert(false, 503, 'La conexión de Correo necesita revisarse desde el panel.');
    }
  }
  async function status() {
    const row = await stored();
    let saved;
    try {
      if (row?.owner_email === config.ownerEmail && row.encrypted) saved = unseal(row.encrypted);
    } catch {
      /* Never return stored secrets or cipher errors. */
    }
    const legacy =
      !row && Boolean(config.correo.user && config.correo.password && config.correo.customer);
    return {
      configured: Boolean(configured()),
      connected: Boolean(saved),
      inspection,
      source: row ? 'panel' : legacy ? 'environment' : 'none',
      environment: saved?.environment || (config.correo.production ? 'production' : 'test'),
      customerId: saved?.customerId || '',
      origin: config.correo.origin,
      updated: row?.updated || 0,
      needsReconnect: Boolean(row?.encrypted && !saved),
      checkoutReady: Boolean(
        saved?.environment === 'production' || (legacy && config.correo.production),
      ),
    };
  }
  async function quote(postalCode, dimensions) {
    const current = await credentials();
    assert(
      !config.production || current.correo.production,
      503,
      'Los envíos reales todavía no están habilitados. Contactanos para consultar.',
    );
    return createCorreo(current, fetcher).quote(postalCode, dimensions);
  }
  function routes(ownerOnly) {
    const router = Router();
    router.use(ownerOnly);
    router.get('/', async (_req, res) => res.json(await status()));
    router.put('/', async (req, res) => {
      const input = z
        .object({
          user: z.string().trim().min(1).max(200),
          password: z.string().min(1).max(500),
          customerId: z
            .string()
            .trim()
            .regex(/^\d{1,30}$/),
          environment: z.enum(['test', 'production']),
          expectedUpdated: z.number().int().min(0),
        })
        .strict()
        .parse(req.body);
      assert(configured(), 503, 'Falta preparar el cifrado del servidor para conectar Correo.');
      // Inspection never stores entered provider credentials or calls the provider.
      const value = inspection
        ? { user: 'demo', password: 'demo', customerId: '0000000000', environment: 'test' }
        : {
            user: input.user,
            password: input.password,
            customerId: input.customerId,
            environment: input.environment,
          };
      if (!inspection) {
        try {
          // A quotation validates both API credentials and customer ID, without buying a shipment.
          await createCorreo(providerConfig(value), fetcher).quote('1000', {
            weight: 500,
            height: 10,
            width: 10,
            length: 10,
          });
        } catch {
          assert(
            false,
            409,
            'Correo no pudo validar estos datos y cotizar un envío. Revisá usuario API, clave, ID de cliente y ambiente; tu conexión anterior se conserva.',
          );
        }
      }
      await transaction(db, async () => {
        const row = await stored();
        assert(
          (row?.updated || 0) === input.expectedUpdated,
          409,
          'La configuración cambió mientras la editabas. Actualizá y volvé a intentar.',
        );
        await db
          .prepare(
            'INSERT INTO shipping_account(id,owner_email,encrypted,updated) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET owner_email=excluded.owner_email,encrypted=excluded.encrypted,updated=excluded.updated',
          )
          .run(config.ownerEmail, seal(value), Math.max(Date.now(), (row?.updated || 0) + 1));
      });
      res.json(await status());
    });
    router.delete('/', async (_req, res) => {
      await transaction(db, async () => {
        const row = await stored();
        // Keep an explicit disabled state so old environment credentials cannot reconnect it.
        await db
          .prepare(
            'INSERT INTO shipping_account(id,owner_email,encrypted,updated) VALUES(1,?,NULL,?) ON CONFLICT(id) DO UPDATE SET owner_email=excluded.owner_email,encrypted=NULL,updated=excluded.updated',
          )
          .run(config.ownerEmail, Math.max(Date.now(), (row?.updated || 0) + 1));
      });
      res.json(await status());
    });
    return router;
  }
  return { status, quote, routes };
}
