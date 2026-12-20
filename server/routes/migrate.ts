import { Router } from 'express';
import { z } from 'zod';
import { now } from '../db';
import { logActivity } from '../activity';
import { HttpError, asyncRoute, parseBody, type AppRequest } from '../http';
import { newId } from '../security';

const legacyProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional().default(''),
  tastingNotes: z.string().optional().default(''),
  price: z.number().min(0),
  category: z.string(),
  image: z.string(),
  isDrink: z.boolean().optional().default(true),
  customizable: z.boolean().optional().default(true),
  temperatures: z.array(z.enum(['Hot', 'Iced'])).optional(),
  defaultTemp: z.enum(['Hot', 'Iced']).optional(),
  caffeineLevel: z.enum(['None', 'Low', 'Medium', 'High']).optional().default('Medium'),
  caffeineMg: z.number().optional().default(0),
  allergens: z.array(z.string()).optional().default([]),
  tags: z.array(z.string()).optional().default([]),
  popularity: z.number().optional().default(70),
  inStock: z.boolean().optional().default(true),
});

const legacyOrderSchema = z.object({
  id: z.string(),
  code: z.string(),
  createdAt: z.string(),
  status: z.string(),
  orderType: z.enum(['Pickup', 'Dine-In']),
  customerName: z.string(),
  contact: z.string(),
  pickupTime: z.string(),
  tableNumber: z.string().optional(),
  paymentId: z.string(),
  paymentMethod: z.enum(['QR', 'Card', 'Counter']),
  paymentStatus: z.enum(['Paid', 'Pending', 'Failed']),
  items: z.array(z.object({
    itemId: z.string().nullable().optional(),
    name: z.string(),
    price: z.number().optional().default(0),
    image: z.string().optional().default(''),
    quantity: z.number(),
    options: z.record(z.string(), z.unknown()).optional().default({}),
    unitPrice: z.number(),
    isDrink: z.boolean().optional(),
    customizable: z.boolean().optional(),
  })),
  subtotal: z.number(),
  discount: z.number().optional().default(0),
  promoCode: z.string().optional(),
  tax: z.number(),
  total: z.number(),
});

const legacyPaymentSchema = z.object({
  paymentId: z.string(),
  method: z.enum(['QR', 'Card', 'Counter']),
  amount: z.number(),
  status: z.enum(['Paid', 'Pending', 'Failed']),
  paidAt: z.string().nullable().optional(),
  createdAt: z.string(),
  label: z.string().optional().default(''),
});

const migrationSchema = z.object({
  products: z.array(legacyProductSchema).optional(),
  orders: z.array(legacyOrderSchema).optional(),
  payments: z.array(legacyPaymentSchema).optional(),
  promos: z.array(z.object({
    code: z.string(),
    type: z.enum(['percent', 'flat']),
    value: z.number(),
    minSubtotal: z.number().optional(),
    label: z.string().optional(),
  })).optional(),
});

function mapStatus(status: string): string {
  if (status === 'Order Received') return 'New Order';
  if (status === 'Brewing / Preparing') return 'Preparing';
  if (['New Order', 'Confirmed', 'Preparing', 'Ready for Pickup', 'Completed', 'Cancelled'].includes(status)) return status;
  return 'New Order';
}

export function migrateRouter(): Router {
  const router = Router();

  router.post('/legacy', asyncRoute((req, res) => {
    const input = parseBody(migrationSchema, req.body);
    const request = req as AppRequest;
    const db = request.db;
    const user = request.user!;
    const isAdmin = user.role === 'admin';
    const result = { products: 0, orders: 0, payments: 0, promos: 0 };

    if ((input.products?.length || input.promos?.length) && !isAdmin) {
      throw new HttpError(403, 'Only an admin can import products and promotions.');
    }

    db.transaction(() => {
      for (const product of input.products ?? []) {
        if (db.prepare('SELECT id FROM products WHERE id = ?').get(product.id)) continue;
        let category = db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE').get(product.category) as { id: string } | undefined;
        if (!category) {
          const id = newId('cat');
          db.prepare('INSERT INTO categories (id, name, description, image, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
            .run(id, product.category, `${product.category} selection.`, product.image, now(), now());
          category = { id };
        }
        db.prepare(`
          INSERT INTO products (
            id, category_id, name, description, tasting_notes, image, is_drink, customizable,
            temperatures, default_temp, caffeine_level, caffeine_mg, allergens, tags, popularity,
            is_available, regular_price, sale_price, stock_qty, low_stock_threshold, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, 5, ?, ?)
        `).run(
          product.id, category.id, product.name, product.description, product.tastingNotes, product.image,
          product.isDrink ? 1 : 0, product.customizable ? 1 : 0,
          JSON.stringify(product.temperatures ?? []), product.defaultTemp ?? 'Hot', product.caffeineLevel,
          product.caffeineMg, JSON.stringify(product.allergens), JSON.stringify(product.tags), product.popularity,
          product.inStock ? 1 : 0, product.price, product.inStock ? 50 : 0, now(), now(),
        );
        for (const [name, delta] of [['Small', 0], ['Medium', product.isDrink ? 0.75 : 0], ['Large', product.isDrink ? 1.25 : 0]] as const) {
          db.prepare('INSERT OR IGNORE INTO product_variants (id, product_id, name, price_delta, stock_qty) VALUES (?, ?, ?, ?, ?)')
            .run(`${product.id}_${name.toLowerCase()}`, product.id, name, delta, product.inStock ? 50 : 0);
        }
        result.products += 1;
      }

      for (const promo of input.promos ?? []) {
        const code = promo.code.toUpperCase();
        if (db.prepare('SELECT id FROM promo_codes WHERE code = ?').get(code)) continue;
        db.prepare(`
          INSERT INTO promo_codes (id, code, type, value, min_order_amount, starts_at, expires_at, label, active, usage_limit, used_count, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, 1, NULL, 0, ?, ?)
        `).run(newId('promo'), code, promo.type === 'flat' ? 'fixed' : 'percent', promo.value, promo.minSubtotal ?? 0, promo.label ?? '', now(), now());
        result.promos += 1;
      }

      for (const payment of input.payments ?? []) {
        if (!input.orders?.some((order) => order.paymentId === payment.paymentId)) continue;
        if (db.prepare('SELECT id FROM payments WHERE id = ?').get(payment.paymentId)) continue;
        const order = db.prepare('SELECT id FROM orders WHERE idempotency_key = ?').get(`legacy_${input.orders?.find((o) => o.paymentId === payment.paymentId)?.id}`) as { id: string } | undefined;
        if (!order) continue;
        db.prepare(`
          INSERT INTO payments (id, order_id, method, amount, currency, status, paid_at, created_at, label)
          VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, ?)
        `).run(payment.paymentId, order.id, payment.method, payment.amount, payment.status, payment.paidAt ?? null, payment.createdAt, payment.label);
        result.payments += 1;
      }

      for (const order of input.orders ?? []) {
        if (!isAdmin) {
          const allowedContact = [user.email, user.phone].filter(Boolean).map((value) => value!.toLowerCase());
          if (!allowedContact.includes(order.contact.toLowerCase()) && order.customerName !== user.name) {
            continue;
          }
        }
        if (db.prepare('SELECT id FROM orders WHERE idempotency_key = ?').get(`legacy_${order.id}`)) continue;
        if (db.prepare('SELECT id FROM orders WHERE code = ?').get(order.code)) continue;
        const timestamp = now();
        const customerName = order.customerName;
        const contact = order.contact;
        const isEmail = contact.includes('@');
        let customer = db.prepare('SELECT id FROM customers WHERE (? IS NOT NULL AND email = ?) OR (? IS NOT NULL AND phone = ?)')
          .get(isEmail ? contact.toLowerCase() : null, isEmail ? contact.toLowerCase() : null, isEmail ? null : contact, isEmail ? null : contact) as { id: string } | undefined;
        if (!customer) {
          const customerId = newId('cus');
          db.prepare('INSERT INTO customers (id, user_id, name, email, phone, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
            .run(customerId, user.id, customerName, isEmail ? contact.toLowerCase() : null, isEmail ? null : contact, timestamp, timestamp);
          customer = { id: customerId };
        }
        const status = mapStatus(order.status);
        const taxRate = order.subtotal ? order.tax / order.subtotal : 0.1;
        db.prepare(`
          INSERT INTO orders (
            id, code, customer_id, customer_name, contact, access_token_hash, order_type, pickup_time,
            table_number, status, promo_id, promo_code, subtotal, discount, tax, total, tax_rate,
            currency, idempotency_key, created_at, updated_at, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?)
        `).run(
          order.id, order.code, customer.id, customerName, contact,
          newId('access'), order.orderType, order.pickupTime, order.tableNumber ?? null,
          status, order.promoCode ?? null, order.subtotal, order.discount, order.tax, order.total,
          taxRate, `legacy_${order.id}`, order.createdAt, timestamp, status === 'Completed' ? timestamp : null,
        );
        for (const item of order.items) {
          db.prepare(`
            INSERT INTO order_items (id, order_id, product_id, name, image, quantity, unit_price, options, line_total)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            newId('itm'), order.id, item.itemId ?? null, item.name, item.image,
            item.quantity, item.unitPrice, JSON.stringify(item.options), Math.round(item.unitPrice * item.quantity * 100) / 100,
          );
        }
        db.prepare(`
          INSERT INTO order_events (id, order_id, from_status, to_status, actor_id, actor_name, created_at)
          VALUES (?, ?, NULL, ?, NULL, 'Legacy import', ?)
        `).run(newId('evt'), order.id, status, order.createdAt);
        result.orders += 1;
      }
    })();

    if (result.products || result.orders || result.promos) {
      logActivity(db, request, 'data.import', 'legacy', user.id, result);
    }
    res.json({ imported: result });
  }));

  return router;
}
