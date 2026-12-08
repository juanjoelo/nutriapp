// Isolated local fixture. No production account, data or external services.
import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { hashPassword } from '../server/auth.js';
import { notifyOrderPaid, notifyAppointment } from '../server/admin-inbox.js';
if (process.env.NODE_ENV !== 'test') throw new Error('Test server requires NODE_ENV=test');
const dir = mkdtempSync(path.join(tmpdir(), 'vanina-e2e-'));
const config = readConfig({
  DATA_DIR: dir,
  OWNER_EMAIL: 'owner@example.test',
  APP_URL: 'http://127.0.0.1:4173',
  COUNTRY_EDGE_KEY: 'isolated-browser-country-fixture-key-123456',
  SHIPPING_ENCRYPTION_KEY: 'b'.repeat(64),
});
const { app, db } = await createApp(config, {
  // All browser scenarios share one loopback address and run much faster than a person.
  // Production entrypoints never provide these fixture overrides.
  apiRateLimit: 10000,
  authRateLimit: 100,
  correoFetch: async (url, options) => ({
    ok: true,
    json: async () =>
      url.endsWith('/token')
        ? { token: 'browser-only-token' }
        : {
            customerId: JSON.parse(options.body).customerId,
            rates: [{ deliveredType: 'D', price: 4200, productName: 'Paq.ar fixture' }],
            validTo: new Date(Date.now() + 600000).toISOString(),
          },
  }),
  mail: {
    async send() {},
  },
  correo: {
    async quote() {
      return {
        cents: 420000,
        service: 'Paq.ar prueba',
        expires: Date.now() + 600000,
      };
    },
  },
  mp: {
    async getPayment() {
      throw new Error('No real payments in browser tests');
    },
  },
});
await db
  .prepare('UPDATE owner SET password_hash=? WHERE id=1')
  .run(await hashPassword('browser-test-password'));
const products = [];
for (const [name, price, units] of [
  ['Prueba · Granola artesanal', 120000, 6],
  ['Prueba · Mix de semillas', 180000, 3],
  ['Prueba · Infusión natural', 80000, 0],
]) {
  const id = randomUUID(),
    image = randomUUID() + '.webp';
  copyFileSync('public/images/mesa-natural.webp', path.join(dir, 'uploads', image));
  await db
    .prepare(
      'INSERT INTO products(id,name,description,category,price_cents,image,weight,height,width,length,active,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
    )
    .run(
      id,
      name,
      'Producto ficticio para verificar la interfaz, no disponible para venta real.',
      'Pruebas',
      price,
      '/uploads/' + image,
      500,
      8,
      12,
      15,
      1,
      Date.now(),
    );
  products.push({
    id,
    name,
    priceCents: price,
    quantity: units,
  });
}
for (let i = 0; i < 2; i++) {
  const p = products[i],
    id = randomUUID();
  await db
    .prepare(
      `INSERT INTO orders(id,request_key,quote_id,customer,items,subtotal_cents,shipping_cents,total_cents,shipping,status,created)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      randomUUID(),
      randomUUID(),
      JSON.stringify({
        name: 'Cliente de prueba ' + (i + 1),
        email: 'test@example.test',
        phone: '1122334455',
        street: 'Calle ficticia',
        number: '123',
        apartment: '',
        city: 'Córdoba',
        province: 'Córdoba',
        postalCode: '5000',
      }),
      JSON.stringify([p]),
      p.priceCents * p.quantity,
      420000,
      p.priceCents * p.quantity + 420000,
      JSON.stringify({
        service: 'Paq.ar prueba',
        origin: '5881',
        dimensions: {
          weight: 1000,
          height: 20,
          width: 20,
          length: 20,
        },
      }),
      'paid',
      Date.now(),
    );
  await notifyOrderPaid(db, await db.prepare('SELECT * FROM orders WHERE id=?').get(id));
}
const packId = randomUUID(),
  appointmentId = randomUUID(),
  starts = Date.now() + 120 * 86400000;
await db
  .prepare(
    'INSERT INTO booking_packages(id,token_hash,request_key,service_id,service,customer,created,payment_status) VALUES(?,?,?,?,?,?,?,?)',
  )
  .run(
    packId,
    randomUUID(),
    randomUUID(),
    randomUUID(),
    JSON.stringify({ name: 'Consulta de prueba', duration: 30, sessions: 1 }),
    JSON.stringify({
      name: 'Paciente de notificación',
      email: 'patient@example.test',
      phone: '1111111111',
    }),
    Date.now(),
    'paid',
  );
await db
  .prepare(
    "INSERT INTO appointments(id,package_id,starts,ends,created,status) VALUES(?,?,?,?,?,'confirmed')",
  )
  .run(appointmentId, packId, starts, starts + 1800000, Date.now());
await notifyAppointment(db, appointmentId, 'confirmed');
for (const [name, endOffset] of [
  ['Paciente ya finalizó', -60000],
  ['Paciente por finalizar', 180000],
]) {
  const testPack = randomUUID(),
    testAppointment = randomUUID(),
    ends = Date.now() + endOffset;
  await db
    .prepare(
      'INSERT INTO booking_packages(id,token_hash,request_key,service_id,service,customer,created,payment_status) VALUES(?,?,?,?,?,?,?,?)',
    )
    .run(
      testPack,
      randomUUID(),
      randomUUID(),
      randomUUID(),
      JSON.stringify({ name: 'Consulta de prueba', duration: 30, sessions: 1 }),
      JSON.stringify({ name, email: 'agenda@example.test', phone: '1111111111' }),
      Date.now(),
      'paid',
    );
  await db
    .prepare(
      "INSERT INTO appointments(id,package_id,starts,ends,created,status) VALUES(?,?,?,?,?,'confirmed')",
    )
    .run(testAppointment, testPack, ends - 1800000, ends, Date.now());
}
const server = app.listen(4173, '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(async () => {
      await db.close();
      rmSync(dir, {
        recursive: true,
        force: true,
      });
      process.exit(0);
    }),
  );
