import { Router } from 'express';
import { z } from 'zod';
import { logActivity } from '../../activity';
import { now } from '../../db';
import { HttpError, asyncRoute, parseBody, type AppRequest } from '../../http';
import { newId } from '../../security';
import { parseJson, serializeCustomer, serializeOrder } from '../../serialize';

const NEXT_STATUS: Record<string, string[]> = {
  'New Order': ['Confirmed', 'Cancelled'],
  Confirmed: ['Preparing', 'Cancelled'],
  Preparing: ['Ready for Pickup', 'Cancelled'],
  'Ready for Pickup': ['Completed', 'Cancelled'],
  Completed: [],
  Cancelled: [],
};

function requireRow<T extends Record<string, any>>(row: T | undefined, message: string): T {
  if (!row) throw new HttpError(404, message);
  return row;
}

export function adminOrdersRouter(): Router {
  const router = Router();

  router.get('/orders', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : null;
    const payment = typeof req.query.payment === 'string' && req.query.payment !== 'all' ? req.query.payment : null;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const from = typeof req.query.from === 'string' && req.query.from ? req.query.from : null;
    const to = typeof req.query.to === 'string' && req.query.to ? req.query.to : null;
    const limit = Math.min(1000, Math.max(1, Number(req.query.limit ?? 500)));

    const clauses: string[] = ['1=1'];
    const params: unknown[] = [];
    if (status) { clauses.push('o.status = ?'); params.push(status); }
    if (payment) { clauses.push('p.status = ?'); params.push(payment); }
    if (from) { clauses.push('o.created_at >= ?'); params.push(from); }
    if (to) { clauses.push('o.created_at <= ?'); params.push(`${to}T23:59:59.999Z`); }
    if (search) {
      clauses.push('(o.code LIKE ? OR o.customer_name LIKE ? OR o.contact LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const rows = db.prepare(`
      SELECT o.* FROM orders o LEFT JOIN payments p ON p.order_id = o.id
      WHERE ${clauses.join(' AND ')} ORDER BY o.created_at DESC LIMIT ?
    `).all(...params, limit) as Record<string, any>[];
    res.json({ orders: rows.map((row) => serializeOrder(db, row)) });
  }));

  router.get('/orders/:id', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const row = requireRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Order not found.');
    res.json({ order: serializeOrder(db, row) });
  }));

  router.patch('/orders/:id/status', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      status: z.enum(['New Order', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled']),
      note: z.string().trim().max(300).optional(),
    }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const order = requireRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Order not found.');
    if (!NEXT_STATUS[order.status]?.includes(input.status)) {
      throw new HttpError(400, `Cannot move an order from ${order.status} to ${input.status}.`);
    }
    const timestamp = now();
    db.transaction(() => {
      db.prepare('UPDATE orders SET status = ?, updated_at = ?, completed_at = ? WHERE id = ?')
        .run(input.status, timestamp, input.status === 'Completed' ? timestamp : order.completed_at, order.id);
      if (input.status === 'Cancelled') {
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id) as Record<string, any>[];
        const adjust = db.prepare(`
          INSERT INTO inventory_adjustments (id, product_id, variant_id, delta, previous_qty, new_qty, reason, actor_id, actor_name, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const item of items) {
          if (!item.product_id) continue;
          const product = db.prepare('SELECT id, stock_qty FROM products WHERE id = ?').get(item.product_id) as Record<string, any> | undefined;
          if (!product) continue;
          const qty = Number(item.quantity);
          const options = parseJson<Record<string, any>>(item.options, {});
          const variantName = typeof options.size === 'string' ? options.size : null;
          const variant = variantName
            ? db.prepare('SELECT id, stock_qty FROM product_variants WHERE product_id = ? AND name = ?').get(product.id, variantName) as Record<string, any> | undefined
            : undefined;
          const productPrev = Number(product.stock_qty);
          const productNext = productPrev + qty;
          db.prepare('UPDATE products SET stock_qty = ?, is_available = CASE WHEN ? > 0 THEN 1 ELSE is_available END, updated_at = ? WHERE id = ?')
            .run(productNext, productNext, timestamp, product.id);
          adjust.run(newId('inv'), product.id, null, qty, productPrev, productNext, `Order ${order.code} cancelled`, request.user!.id, request.user!.name, timestamp);
          if (variant) {
            const variantPrev = Number(variant.stock_qty);
            const variantNext = variantPrev + qty;
            db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(variantNext, variant.id);
            adjust.run(newId('inv'), product.id, variant.id, qty, variantPrev, variantNext, `Order ${order.code} cancelled`, request.user!.id, request.user!.name, timestamp);
          }
        }
        if (order.promo_id) {
          db.prepare('UPDATE promo_codes SET used_count = CASE WHEN used_count > 0 THEN used_count - 1 ELSE 0 END WHERE id = ?').run(order.promo_id);
        }
      }
      db.prepare(`
        INSERT INTO order_events (id, order_id, from_status, to_status, actor_id, actor_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(`evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, order.id, order.status, input.status, request.user!.id, request.user!.name, timestamp);
    })();
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as Record<string, any>;
    logActivity(db, request, 'order.status', 'order', order.id, { code: order.code, from: order.status, to: input.status, note: input.note });
    res.json({ order: serializeOrder(db, row) });
  }));

  router.patch('/orders/:id/payment', asyncRoute((req, res) => {
    const input = parseBody(z.object({ status: z.enum(['Paid', 'Failed']) }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const order = requireRow(db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Order not found.');
    const payment = requireRow(db.prepare('SELECT * FROM payments WHERE order_id = ?').get(order.id) as Record<string, any> | undefined, 'Payment record not found.');
    if (payment.status !== 'Pending') throw new HttpError(400, 'Only pending payments can be updated.');
    const timestamp = now();
    db.prepare('UPDATE payments SET status = ?, paid_at = ? WHERE id = ?').run(input.status, input.status === 'Paid' ? timestamp : null, payment.id);
    logActivity(db, request, 'order.payment', 'order', order.id, { code: order.code, status: input.status });
    const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as Record<string, any>;
    res.json({ order: serializeOrder(db, row) });
  }));

  router.get('/customers', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rows = db.prepare(`
      SELECT * FROM customers WHERE ? = '' OR name LIKE ? OR email LIKE ? OR phone LIKE ? ORDER BY created_at DESC
    `).all(search, `%${search}%`, `%${search}%`, `%${search}%`) as Record<string, any>[];
    res.json({ customers: rows.map((row) => serializeCustomer(db, row)) });
  }));

  router.get('/customers/:id', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const row = requireRow(db.prepare('SELECT * FROM customers WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Customer not found.');
    const orders = db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC').all(row.id) as Record<string, any>[];
    res.json({
      customer: {
        ...serializeCustomer(db, row),
        orders: orders.map((order) => serializeOrder(db, order)),
      },
    });
  }));

  router.get('/notifications', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
    const rows = db.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT ?').all(limit) as Record<string, any>[];
    const unread = (db.prepare('SELECT COUNT(*) AS count FROM notifications WHERE read_at IS NULL').get() as { count: number }).count;
    res.json({
      unread,
      notifications: rows.map((row) => ({
        id: row.id,
        type: row.type,
        title: row.title,
        body: row.body,
        entityId: row.entity_id,
        readAt: row.read_at,
        createdAt: row.created_at,
      })),
    });
  }));

  router.patch('/notifications/read-all', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    db.prepare('UPDATE notifications SET read_at = ? WHERE read_at IS NULL').run(now());
    res.json({ ok: true });
  }));

  router.patch('/notifications/:id/read', asyncRoute((req, res) => {
    const request = req as AppRequest;
    const db = request.db;
    const row = requireRow(db.prepare('SELECT id FROM notifications WHERE id = ?').get(req.params.id) as { id: string } | undefined, 'Notification not found.');
    db.prepare('UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?').run(now(), row.id);
    res.json({ ok: true });
  }));

  router.get('/activity', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 100)));
    const rows = db.prepare('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?').all(limit) as Record<string, any>[];
    res.json({
      activity: rows.map((row) => ({
        id: row.id,
        actorName: row.actor_name,
        action: row.action,
        entity: row.entity,
        entityId: row.entity_id,
        details: JSON.parse(row.details || '{}'),
        createdAt: row.created_at,
      })),
    });
  }));

  return router;
}
