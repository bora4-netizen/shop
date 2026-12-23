import { Router } from 'express';
import { z } from 'zod';
import { readCookie } from '../auth';
import { now } from '../db';
import { HttpError, asyncRoute, parseBody, type AppRequest } from '../http';
import { checkLowStock, notifyNewOrder } from '../notifications';
import { evaluatePromo } from '../promos';
import { newId, newToken, hashToken } from '../security';
import { serializeCategory, serializeOrder, serializeProduct, serializeSettings } from '../serialize';

export const ACCESS_COOKIE = 'rr_order_access';

const MILK_PRICES: Record<string, number> = { Whole: 0, Skim: 0, Oat: 0.6, Almond: 0.6, Soy: 0.5 };
const ADDON_PRICES: Record<string, number> = {
  'Extra Espresso Shot': 1,
  'Vanilla Syrup': 0.5,
  'Caramel Drizzle': 0.5,
  'Whipped Cream': 0.5,
};

const optionsSchema = z.object({
  size: z.enum(['Small', 'Medium', 'Large']).default('Small'),
  temperature: z.enum(['Hot', 'Iced']).default('Hot'),
  milk: z.enum(['Whole', 'Skim', 'Oat', 'Almond', 'Soy']).default('Whole'),
  sweetness: z.enum(['0%', '25%', '50%', '75%', '100%']).default('50%'),
  addons: z.array(z.string().max(60)).max(10).default([]),
  specialInstructions: z.string().max(300).default(''),
}).default(() => ({
  size: 'Small' as const,
  temperature: 'Hot' as const,
  milk: 'Whole' as const,
  sweetness: '50%' as const,
  addons: [] as string[],
  specialInstructions: '',
}));

const orderSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(120),
  customerName: z.string().trim().min(2).max(100),
  contact: z.string().trim().min(5).max(160).refine((value) => {
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const phone = /^[\d\s()+-]{7,}$/.test(value) && value.replace(/\D/g, '').length >= 7;
    return email || phone;
  }, 'Enter a valid email or phone number.'),
  orderType: z.enum(['Pickup', 'Dine-In']),
  pickupTime: z.string().trim().min(1).max(80),
  tableNumber: z.string().trim().max(20).optional(),
  paymentMethod: z.enum(['QR', 'Card', 'Counter']),
  promoCode: z.string().trim().max(40).optional(),
  items: z.array(z.object({
    productId: z.string().min(1),
    variantName: z.enum(['Small', 'Medium', 'Large']).optional(),
    quantity: z.number().int().min(1).max(20),
    options: optionsSchema,
  })).min(1).max(50),
});

function makeOrderCode(db: AppRequest['db']): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = `RR-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!db.prepare('SELECT id FROM orders WHERE code = ?').get(code)) return code;
  }
  throw new HttpError(500, 'Unable to allocate an order code. Please try again.');
}

function makePaymentId(db: AppRequest['db']): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = `PAY-${Math.floor(10000 + Math.random() * 90000)}`;
    if (!db.prepare('SELECT id FROM payments WHERE id = ?').get(id)) return id;
  }
  throw new HttpError(500, 'Unable to allocate a payment id. Please try again.');
}

function findOrCreateCustomer(db: AppRequest['db'], name: string, contact: string, userId: string | null): string {
  const isEmail = contact.includes('@');
  const email = isEmail ? contact.toLowerCase() : null;
  const phone = isEmail ? null : contact;
  const existing = db.prepare(`
    SELECT id FROM customers
    WHERE (? IS NOT NULL AND email = ?) OR (? IS NOT NULL AND phone = ?) OR (? IS NOT NULL AND user_id = ?)
    ORDER BY CASE WHEN user_id IS NULL THEN 1 ELSE 0 END LIMIT 1
  `).get(email, email, phone, phone, userId, userId) as { id: string } | undefined;
  if (existing) {
    db.prepare('UPDATE customers SET name = ?, user_id = COALESCE(user_id, ?), updated_at = ? WHERE id = ?').run(name, userId, now(), existing.id);
    return existing.id;
  }
  const id = newId('cus');
  const timestamp = now();
  db.prepare(`
    INSERT INTO customers (id, user_id, name, email, phone, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, userId, name, email, phone, timestamp, timestamp);
  return id;
}

export function publicRouter(): Router {
  const router = Router();

  router.get('/settings', asyncRoute((req, res) => {
    const row = (req as AppRequest).db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    res.json({ settings: serializeSettings(row) });
  }));

  router.get('/categories', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const rows = db.prepare('SELECT * FROM categories ORDER BY sort_order, name').all() as Record<string, any>[];
    res.json({ categories: rows.map((row) => serializeCategory(db, row)) });
  }));

  router.get('/catalog', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order, name').all() as Record<string, any>[];
    const products = db.prepare('SELECT * FROM products ORDER BY popularity DESC, name').all() as Record<string, any>[];
    res.json({
      settings: serializeSettings(settings),
      categories: categories.map((row) => serializeCategory(db, row)),
      products: products.map((row) => serializeProduct(db, row)),
    });
  }));

  router.get('/promo/validate', asyncRoute((req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const subtotal = Number(req.query.subtotal ?? 0);
    if (!Number.isFinite(subtotal) || subtotal < 0) throw new HttpError(400, 'Invalid subtotal.');
    const result = evaluatePromo((req as AppRequest).db, code, subtotal);
    res.json({
      promo: result ? {
        code: result.promo.code,
        label: result.promo.label,
        type: result.promo.type,
        value: result.promo.value,
        minOrderAmount: result.promo.min_order_amount,
      } : null,
      discount: result?.discount ?? 0,
    });
  }));

  router.post('/orders', asyncRoute((req, res) => {
    const input = parseBody(orderSchema, req.body);
    const request = req as AppRequest;
    const db = request.db;

    const existing = db.prepare('SELECT * FROM orders WHERE idempotency_key = ?').get(input.idempotencyKey) as Record<string, any> | undefined;
    if (existing) {
      res.json({ order: serializeOrder(db, existing), reused: true });
      return;
    }

    const settings = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    if (settings.maintenance_mode && request.user?.role !== 'admin') {
      throw new HttpError(503, settings.maintenance_message || 'The store is temporarily closed for maintenance. Please try again later.');
    }
    const taxRate = settings.tax_rate;
    const pricedItems: {
      productId: string;
      name: string;
      image: string;
      quantity: number;
      unitPrice: number;
      options: Record<string, unknown>;
      variantId: string | null;
      variantName: string;
      productStock: number;
      variantStock: number | null;
    }[] = [];

    for (const item of input.items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId) as Record<string, any> | undefined;
      if (!product || !product.is_available) throw new HttpError(400, `Product "${item.productId}" is not available.`);
      const variantName = item.variantName ?? item.options.size;
      const variant = db.prepare('SELECT * FROM product_variants WHERE product_id = ? AND name = ?').get(product.id, variantName) as Record<string, any> | undefined;
      if (!variant) throw new HttpError(400, `Variant ${variantName} is not available for ${product.name}.`);
      if (product.stock_qty < item.quantity || variant.stock_qty < item.quantity) {
        throw new HttpError(409, `${product.name} (${variantName}) does not have enough stock.`);
      }
      let unitPrice = (product.sale_price == null ? product.regular_price : product.sale_price) + variant.price_delta;
      if (product.is_drink && product.customizable) {
        for (const addon of item.options.addons) unitPrice += ADDON_PRICES[addon] ?? 0;
        unitPrice += MILK_PRICES[item.options.milk] ?? 0;
      }
      unitPrice = Math.round(unitPrice * 100) / 100;
      pricedItems.push({
        productId: product.id,
        name: product.name,
        image: product.image,
        quantity: item.quantity,
        unitPrice,
        options: { ...item.options, isDrink: Boolean(product.is_drink), customizable: Boolean(product.customizable) },
        variantId: variant.id,
        variantName,
        productStock: product.stock_qty,
        variantStock: variant.stock_qty,
      });
    }

    // Validate the combined demand. A cart can contain the same product more
    // than once (for example, separate sizes), so checking each line alone can
    // otherwise allow an order to oversell stock.
    const productDemand = new Map<string, { quantity: number; stock: number; name: string }>();
    const variantDemand = new Map<string, { quantity: number; stock: number; name: string; variantName: string }>();
    for (const item of pricedItems) {
      const product = productDemand.get(item.productId) ?? { quantity: 0, stock: item.productStock, name: item.name };
      product.quantity += item.quantity;
      productDemand.set(item.productId, product);
      if (item.variantId && item.variantStock != null) {
        const variant = variantDemand.get(item.variantId) ?? { quantity: 0, stock: item.variantStock, name: item.name, variantName: item.variantName };
        variant.quantity += item.quantity;
        variantDemand.set(item.variantId, variant);
      }
    }
    for (const demand of productDemand.values()) {
      if (demand.quantity > demand.stock) throw new HttpError(409, `${demand.name} does not have enough stock.`);
    }
    for (const demand of variantDemand.values()) {
      if (demand.quantity > demand.stock) throw new HttpError(409, `${demand.name} (${demand.variantName}) does not have enough stock.`);
    }

    const subtotal = Math.round(pricedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;
    const promoResult = input.promoCode ? evaluatePromo(db, input.promoCode, subtotal) : null;
    const discount = promoResult?.discount ?? 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = Math.round(taxable * taxRate * 100) / 100;
    const total = Math.round((taxable + tax) * 100) / 100;

    const timestamp = now();
    const id = newId('ord');
    const code = makeOrderCode(db);
    const paymentId = makePaymentId(db);
    const customerId = findOrCreateCustomer(db, input.customerName, input.contact, request.user?.id ?? null);
    const existingAccess = readCookie(request.headers.cookie, ACCESS_COOKIE);
    const accessToken = existingAccess || newToken();
    const paymentStatus = input.paymentMethod === 'Counter' ? 'Pending' : 'Paid';
    const paymentLabel = input.paymentMethod === 'QR' ? 'Digital Wallet (QR)' : input.paymentMethod === 'Card' ? 'Credit / Debit Card' : 'Pay at Counter';

    db.transaction(() => {
      db.prepare(`
        INSERT INTO orders (
          id, code, customer_id, customer_name, contact, access_token_hash, order_type, pickup_time,
          table_number, status, promo_id, promo_code, subtotal, discount, tax, total, tax_rate,
          currency, idempotency_key, created_at, updated_at
        ) VALUES (
          @id, @code, @customerId, @customerName, @contact, @accessTokenHash, @orderType, @pickupTime,
          @tableNumber, 'New Order', @promoId, @promoCode, @subtotal, @discount, @tax, @total, @taxRate,
          @currency, @idempotencyKey, @createdAt, @updatedAt
        )
      `).run({
        id,
        code,
        customerId,
        customerName: input.customerName,
        contact: input.contact,
        accessTokenHash: hashToken(accessToken),
        orderType: input.orderType,
        pickupTime: input.pickupTime,
        tableNumber: input.orderType === 'Dine-In' ? input.tableNumber ?? null : null,
        promoId: promoResult?.promo.id ?? null,
        promoCode: promoResult?.promo.code ?? null,
        subtotal,
        discount,
        tax,
        total,
        taxRate,
        currency: settings.currency,
        idempotencyKey: input.idempotencyKey,
        createdAt: timestamp,
        updatedAt: timestamp,
      });

      const insertItem = db.prepare(`
        INSERT INTO order_items (id, order_id, product_id, name, image, quantity, unit_price, options, line_total)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of pricedItems) {
        insertItem.run(
          newId('itm'), id, item.productId, item.name, item.image, item.quantity,
          item.unitPrice, JSON.stringify(item.options), Math.round(item.unitPrice * item.quantity * 100) / 100,
        );
      }

      db.prepare(`
        INSERT INTO payments (id, order_id, method, amount, currency, status, paid_at, created_at, label)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(paymentId, id, input.paymentMethod, total, settings.currency, paymentStatus, paymentStatus === 'Paid' ? timestamp : null, timestamp, paymentLabel);

      db.prepare(`
        INSERT INTO order_events (id, order_id, from_status, to_status, actor_id, actor_name, created_at)
        VALUES (?, ?, NULL, 'New Order', NULL, 'Customer', ?)
      `).run(newId('evt'), id, timestamp);

      const adjust = db.prepare(`
        INSERT INTO inventory_adjustments (id, product_id, variant_id, delta, previous_qty, new_qty, reason, actor_id, actor_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, NULL, 'Customer', ?)
      `);
      for (const [productId, demand] of productDemand) {
        const newProductStock = demand.stock - demand.quantity;
        db.prepare('UPDATE products SET stock_qty = ?, is_available = CASE WHEN ? = 0 THEN 0 ELSE is_available END, updated_at = ? WHERE id = ?')
          .run(newProductStock, newProductStock, timestamp, productId);
        adjust.run(newId('inv'), productId, null, -demand.quantity, demand.stock, newProductStock, `Order ${code}`, timestamp);
      }
      for (const [variantId, demand] of variantDemand) {
        const newVariantStock = demand.stock - demand.quantity;
        db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(newVariantStock, variantId);
        const productId = pricedItems.find((item) => item.variantId === variantId)!.productId;
        adjust.run(newId('inv'), productId, variantId, -demand.quantity, demand.stock, newVariantStock, `Order ${code}`, timestamp);
      }

      if (promoResult) db.prepare('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?').run(promoResult.promo.id);
      notifyNewOrder(db, { id, code, customer_name: input.customerName, total });
      for (const item of pricedItems) checkLowStock(db, item.productId);
    })();

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, any>;
    const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
    res.append('Set-Cookie', `${ACCESS_COOKIE}=${accessToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${secure}`);
    res.status(201).json({ order: serializeOrder(db, order), reused: false });
  }));

  router.get('/orders/mine', asyncRoute((req, res) => {
    const request = req as AppRequest;
    const db = request.db;
    const accessToken = readCookie(request.headers.cookie, ACCESS_COOKIE);
    const accessHash = accessToken ? hashToken(accessToken) : null;
    const userId = request.user?.id ?? null;
    if (!accessHash && !userId) {
      res.json({ orders: [] });
      return;
    }
    const rows = db.prepare(`
      SELECT * FROM orders
      WHERE (? IS NOT NULL AND access_token_hash = ?) OR (? IS NOT NULL AND customer_id IN (SELECT id FROM customers WHERE user_id = ?))
      ORDER BY created_at DESC LIMIT 100
    `).all(accessHash, accessHash, userId, userId) as Record<string, any>[];
    res.json({ orders: rows.map((row) => serializeOrder(db, row)) });
  }));

  return router;
}
