import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { transaction } from './database.js';
import { assert } from './errors.js';

// Called inside the business transaction. Unique keys survive deletion to prevent
// a repeated payment webhook from bringing back an already dismissed alert.
async function record(db, event) {
  await db
    .prepare(
      `INSERT OR IGNORE INTO admin_inbox
    (id,event_key,kind,target_type,target_id,title,message,created) VALUES(?,?,?,?,?,?,?,?)`,
    )
    .run(
      randomUUID(),
      event.key,
      event.kind,
      event.type,
      event.target,
      event.title,
      event.message,
      Date.now(),
    );
}
export async function notifyOrderPaid(db, order) {
  const customer = JSON.parse(order.customer);
  await record(db, {
    key: 'order-paid:' + order.id,
    kind: 'sale',
    type: 'order',
    target: order.id,
    title: 'Nueva venta · pago confirmado',
    message:
      customer.name +
      ' · ' +
      new Intl.NumberFormat('es-AR', {
        style: 'currency',
        currency: 'ARS',
      }).format(order.total_cents / 100) +
      ' · Pendiente de envío.',
  });
}
export async function notifyAppointment(db, appointmentId, kind, key) {
  const row = await db
    .prepare(
      `SELECT a.*,p.customer,p.service FROM appointments a
    JOIN booking_packages p ON p.id=a.package_id WHERE a.id=?`,
    )
    .get(appointmentId);
  if (!row) throw new Error('Missing appointment for notification');
  const titles = {
    confirmed: 'Nuevo turno confirmado',
    payment_review: 'Pago recibido · revisar horario',
    cancelled: 'Turno cancelado',
    rescheduled: 'Horario reprogramado',
  };
  const when = new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(row.starts);
  await record(db, {
    key: key || kind + ':' + appointmentId,
    kind,
    type: 'appointment',
    target: appointmentId,
    title: titles[kind],
    message: JSON.parse(row.customer).name + ' · ' + JSON.parse(row.service).name + ' · ' + when,
  });
}
export function adminInboxRoutes(db, ownerOnly) {
  const router = Router();
  router.use(ownerOnly);
  router.get('/', async (req, res) => {
    const input = z
      .object({
        filter: z.enum(['all', 'unread']).default('all'),
        page: z.coerce.number().int().min(1).max(100000).default(1),
        summary: z.enum(['true', 'false']).default('false'),
      })
      .parse(req.query);
    // Consistent list/count snapshot even while another instance marks or removes an alert.
    const result = await transaction(db, async () => {
      const unread = (
        await db
          .prepare(
            'SELECT count(*) AS n FROM admin_inbox WHERE deleted_at IS NULL AND read_at IS NULL',
          )
          .get()
      ).n;
      if (input.summary === 'true') return { unread };
      const where =
        'WHERE deleted_at IS NULL' + (input.filter === 'unread' ? ' AND read_at IS NULL' : '');
      const total = (await db.prepare('SELECT count(*) AS n FROM admin_inbox ' + where).get()).n;
      const pages = Math.ceil(total / 20);
      const page = Math.min(input.page, Math.max(1, pages));
      const rows = await db
        .prepare(
          `SELECT id,kind,target_type,target_id,title,message,created,read_at
        FROM admin_inbox ${where} ORDER BY created DESC,id DESC LIMIT 20 OFFSET ?`,
        )
        .all((page - 1) * 20);
      return {
        unread,
        total,
        page,
        pages,
        notifications: rows.map((row) => ({
          id: row.id,
          kind: row.kind,
          title: row.title,
          message: row.message,
          created: row.created,
          readAt: row.read_at,
          target: { type: row.target_type, id: row.target_id },
        })),
      };
    });
    res.json(result);
  });
  router.post('/read-all', async (_req, res) => {
    await transaction(db, () =>
      db
        .prepare('UPDATE admin_inbox SET read_at=? WHERE deleted_at IS NULL AND read_at IS NULL')
        .run(Date.now()),
    );
    res.json({ ok: true });
  });
  router.patch('/:id', async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    const { read } = z.object({ read: z.boolean() }).strict().parse(req.body);
    const changed = await transaction(db, () =>
      db
        .prepare('UPDATE admin_inbox SET read_at=? WHERE id=? AND deleted_at IS NULL')
        .run(read ? Date.now() : null, id),
    );
    assert(changed.changes, 404, 'Este aviso ya fue eliminado.');
    res.json({ ok: true });
  });
  router.delete('/:id', async (req, res) => {
    const id = z.string().uuid().parse(req.params.id);
    // Remove the personal text; keep only the event identity as a deduplication tombstone.
    await transaction(db, () =>
      db
        .prepare(
          "UPDATE admin_inbox SET deleted_at=?,title='',message='' WHERE id=? AND deleted_at IS NULL",
        )
        .run(Date.now(), id),
    );
    res.status(204).end();
  });
  return router;
}
