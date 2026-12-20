import { now } from './db';
import { newId } from './security';
import type { Db } from './db';

export function notify(db: Db, type: 'new_order' | 'low_stock' | 'system', title: string, body: string, entityId?: string | null): void {
  db.prepare(`
    INSERT INTO notifications (id, type, title, body, entity_id, read_at, created_at)
    VALUES (?, ?, ?, ?, ?, NULL, ?)
  `).run(newId('ntf'), type, title, body, entityId ?? null, now());
}

export function notifyNewOrder(db: Db, order: { code: string; customer_name: string; total: number; id: string }): void {
  notify(
    db,
    'new_order',
    `New order ${order.code}`,
    `${order.customer_name} placed an order for $${order.total.toFixed(2)}.`,
    order.id,
  );
}

export function checkLowStock(db: Db, productId: string): void {
  const product = db.prepare('SELECT name, stock_qty, low_stock_threshold FROM products WHERE id = ?').get(productId) as { name: string; stock_qty: number; low_stock_threshold: number } | undefined;
  if (!product || product.stock_qty > product.low_stock_threshold) return;
  const unread = db.prepare(`
    SELECT id FROM notifications WHERE type = 'low_stock' AND entity_id = ? AND read_at IS NULL
  `).get(productId);
  if (unread) return;
  const body = product.stock_qty === 0
    ? `${product.name} is out of stock.`
    : `${product.name} has only ${product.stock_qty} left in stock.`;
  notify(db, 'low_stock', product.stock_qty === 0 ? 'Out of stock' : 'Low stock alert', body, productId);
}
