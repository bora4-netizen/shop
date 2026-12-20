import { Router } from 'express';
import { z } from 'zod';
import { now } from '../../db';
import { logActivity } from '../../activity';
import { HttpError, asyncRoute, parseBody, type AppRequest, type PublicUser } from '../../http';
import { checkLowStock } from '../../notifications';
import { newId, verifyPassword, hashPassword } from '../../security';
import { serializeCategory, serializeProduct, serializePromo, serializeSettings } from '../../serialize';

const imageSchema = z.string().max(4_000_000).refine((value) => {
  if (!value) return true;
  return /^https?:\/\/\S+$/i.test(value) || /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(value);
}, 'Use an http(s) image URL or a supported base64 image.');

const variantSchema = z.object({
  name: z.enum(['Small', 'Medium', 'Large']),
  priceDelta: z.number().min(-100).max(1000),
  stockQty: z.number().int().min(0),
});

const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).default(''),
  categoryId: z.string().min(1),
  tastingNotes: z.string().max(500).default(''),
  image: imageSchema.default(''),
  isDrink: z.boolean().default(true),
  customizable: z.boolean().default(true),
  temperatures: z.array(z.enum(['Hot', 'Iced'])).default(['Hot', 'Iced']),
  defaultTemp: z.enum(['Hot', 'Iced']).default('Hot'),
  caffeineLevel: z.enum(['None', 'Low', 'Medium', 'High']).default('Medium'),
  caffeineMg: z.number().int().min(0).max(1000).default(0),
  allergens: z.array(z.string().max(60)).max(20).default([]),
  tags: z.array(z.enum(['Best Seller', 'Vegan', 'Dairy-Free', 'Gluten-Free', 'Iced', 'Hot'])).default([]),
  popularity: z.number().int().min(1).max(100).default(70),
  isAvailable: z.boolean().default(true),
  regularPrice: z.number().min(0).max(10000),
  salePrice: z.number().min(0).max(10000).nullable().optional(),
  stockQty: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  variants: z.array(variantSchema).max(3).default([]),
});

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(1000).default(''),
  image: imageSchema.default(''),
  sortOrder: z.number().int().min(0).default(0),
});

const promoSchema = z.object({
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/),
  type: z.enum(['percent', 'fixed']),
  value: z.number().positive(),
  minOrderAmount: z.number().min(0).default(0),
  startsAt: z.string().max(30).nullable().optional(),
  expiresAt: z.string().max(30).nullable().optional(),
  label: z.string().trim().max(120).default(''),
  active: z.boolean().default(true),
  usageLimit: z.number().int().min(0).nullable().optional(),
});

function requireRow<T extends Record<string, any>>(row: T | undefined, message: string): T {
  if (!row) throw new HttpError(404, message);
  return row;
}

function writeVariants(db: AppRequest['db'], productId: string, variants: z.infer<typeof variantSchema>[]): void {
  if (variants.length === 0) return;
  for (const variant of variants) {
    db.prepare(`
      INSERT INTO product_variants (id, product_id, name, price_delta, stock_qty)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(product_id, name) DO UPDATE SET price_delta = excluded.price_delta, stock_qty = excluded.stock_qty
    `).run(newId('var'), productId, variant.name, variant.priceDelta, variant.stockQty);
  }
}

export function adminCatalogRouter(): Router {
  const router = Router();

  router.get('/products', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const rows = db.prepare('SELECT * FROM products ORDER BY name').all() as Record<string, any>[];
    res.json({ products: rows.map((row) => serializeProduct(db, row)) });
  }));

  router.post('/products', asyncRoute((req, res) => {
    const input = parseBody(productSchema, req.body);
    const request = req as AppRequest;
    const db = request.db;
    requireRow(db.prepare('SELECT id FROM categories WHERE id = ?').get(input.categoryId) as Record<string, any> | undefined, 'Category not found.');
    const duplicate = db.prepare('SELECT id FROM products WHERE name = ? COLLATE NOCASE').get(input.name);
    if (duplicate) throw new HttpError(409, 'A product with that name already exists.');
    const id = newId('prd');
    const timestamp = now();
    db.transaction(() => {
      db.prepare(`
        INSERT INTO products (
          id, category_id, name, description, tasting_notes, image, is_drink, customizable,
          temperatures, default_temp, caffeine_level, caffeine_mg, allergens, tags, popularity,
          is_available, regular_price, sale_price, stock_qty, low_stock_threshold, created_at, updated_at
        ) VALUES (
          @id, @categoryId, @name, @description, @tastingNotes, @image, @isDrink, @customizable,
          @temperatures, @defaultTemp, @caffeineLevel, @caffeineMg, @allergens, @tags, @popularity,
          @isAvailable, @regularPrice, @salePrice, @stockQty, @lowStockThreshold, @createdAt, @updatedAt
        )
      `).run({
        id,
        categoryId: input.categoryId,
        name: input.name,
        description: input.description,
        tastingNotes: input.tastingNotes,
        image: input.image,
        isDrink: input.isDrink ? 1 : 0,
        customizable: input.customizable ? 1 : 0,
        temperatures: JSON.stringify(input.temperatures),
        defaultTemp: input.defaultTemp,
        caffeineLevel: input.caffeineLevel,
        caffeineMg: input.caffeineMg,
        allergens: JSON.stringify(input.allergens),
        tags: JSON.stringify(input.tags),
        popularity: input.popularity,
        isAvailable: input.isAvailable ? 1 : 0,
        regularPrice: input.regularPrice,
        salePrice: input.salePrice ?? null,
        stockQty: input.stockQty,
        lowStockThreshold: input.lowStockThreshold,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      writeVariants(db, id, input.variants);
      if (input.stockQty > 0) checkLowStock(db, id);
    })();
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, any>;
    logActivity(db, request, 'product.create', 'product', id, { name: input.name });
    res.status(201).json({ product: serializeProduct(db, row) });
  }));

  router.patch('/products/:id', asyncRoute((req, res) => {
    const input = parseBody(productSchema.partial(), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Product not found.');
    if (input.categoryId) requireRow(db.prepare('SELECT id FROM categories WHERE id = ?').get(input.categoryId) as Record<string, any> | undefined, 'Category not found.');
    const next = {
      categoryId: input.categoryId ?? existing.category_id,
      name: input.name ?? existing.name,
      description: input.description ?? existing.description,
      tastingNotes: input.tastingNotes ?? existing.tasting_notes,
      image: input.image ?? existing.image,
      isDrink: input.isDrink ?? Boolean(existing.is_drink),
      customizable: input.customizable ?? Boolean(existing.customizable),
      temperatures: input.temperatures ?? JSON.parse(existing.temperatures || '[]'),
      defaultTemp: input.defaultTemp ?? existing.default_temp,
      caffeineLevel: input.caffeineLevel ?? existing.caffeine_level,
      caffeineMg: input.caffeineMg ?? existing.caffeine_mg,
      allergens: input.allergens ?? JSON.parse(existing.allergens || '[]'),
      tags: input.tags ?? JSON.parse(existing.tags || '[]'),
      popularity: input.popularity ?? existing.popularity,
      isAvailable: input.isAvailable ?? Boolean(existing.is_available),
      regularPrice: input.regularPrice ?? existing.regular_price,
      salePrice: input.salePrice === undefined ? existing.sale_price : input.salePrice,
      stockQty: input.stockQty ?? existing.stock_qty,
      lowStockThreshold: input.lowStockThreshold ?? existing.low_stock_threshold,
    };
    db.transaction(() => {
      db.prepare(`
        UPDATE products SET
          category_id = @categoryId, name = @name, description = @description, tasting_notes = @tastingNotes,
          image = @image, is_drink = @isDrink, customizable = @customizable, temperatures = @temperatures,
          default_temp = @defaultTemp, caffeine_level = @caffeineLevel, caffeine_mg = @caffeineMg,
          allergens = @allergens, tags = @tags, popularity = @popularity, is_available = @isAvailable,
          regular_price = @regularPrice, sale_price = @salePrice, stock_qty = @stockQty,
          low_stock_threshold = @lowStockThreshold, updated_at = @updatedAt
        WHERE id = @id
      `).run({ ...next, id: existing.id, isDrink: next.isDrink ? 1 : 0, customizable: next.customizable ? 1 : 0, isAvailable: next.isAvailable ? 1 : 0, temperatures: JSON.stringify(next.temperatures), allergens: JSON.stringify(next.allergens), tags: JSON.stringify(next.tags), updatedAt: now() });
      if (input.variants) writeVariants(db, existing.id, input.variants);
      if (input.stockQty != null && input.stockQty !== existing.stock_qty) {
        db.prepare(`
          INSERT INTO inventory_adjustments (id, product_id, variant_id, delta, previous_qty, new_qty, reason, actor_id, actor_name, created_at)
          VALUES (?, ?, NULL, ?, ?, ?, 'Admin product update', ?, ?, ?)
        `).run(newId('inv'), existing.id, input.stockQty - existing.stock_qty, existing.stock_qty, input.stockQty, request.user!.id, request.user!.name, now());
      }
      checkLowStock(db, existing.id);
    })();
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(existing.id) as Record<string, any>;
    logActivity(db, request, 'product.update', 'product', existing.id, { name: next.name });
    res.json({ product: serializeProduct(db, row) });
  }));

  router.patch('/products/:id/availability', asyncRoute((req, res) => {
    const input = parseBody(z.object({ isAvailable: z.boolean() }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT id, name FROM products WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Product not found.');
    db.prepare('UPDATE products SET is_available = ?, updated_at = ? WHERE id = ?').run(input.isAvailable ? 1 : 0, now(), existing.id);
    logActivity(db, request, input.isAvailable ? 'product.enable' : 'product.disable', 'product', existing.id, { name: existing.name });
    res.json({ ok: true });
  }));

  router.delete('/products/:id', asyncRoute((req, res) => {
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT id, name FROM products WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Product not found.');
    db.prepare('DELETE FROM products WHERE id = ?').run(existing.id);
    logActivity(db, request, 'product.delete', 'product', existing.id, { name: existing.name });
    res.json({ ok: true });
  }));

  router.get('/categories', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const rows = db.prepare('SELECT * FROM categories ORDER BY sort_order, name').all() as Record<string, any>[];
    res.json({ categories: rows.map((row) => serializeCategory(db, row)) });
  }));

  router.post('/categories', asyncRoute((req, res) => {
    const input = parseBody(categorySchema, req.body);
    const request = req as AppRequest;
    const db = request.db;
    if (db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE').get(input.name)) throw new HttpError(409, 'A category with that name already exists.');
    const id = newId('cat');
    const timestamp = now();
    db.prepare(`
      INSERT INTO categories (id, name, description, image, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, input.name, input.description, input.image, input.sortOrder, timestamp, timestamp);
    const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Record<string, any>;
    logActivity(db, request, 'category.create', 'category', id, { name: input.name });
    res.status(201).json({ category: serializeCategory(db, row) });
  }));

  router.patch('/categories/:id', asyncRoute((req, res) => {
    const input = parseBody(categorySchema.partial(), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Category not found.');
    if (input.name && input.name.toLowerCase() !== existing.name.toLowerCase() && db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id <> ?').get(input.name, existing.id)) {
      throw new HttpError(409, 'A category with that name already exists.');
    }
    db.prepare(`
      UPDATE categories SET name = ?, description = ?, image = ?, sort_order = ?, updated_at = ? WHERE id = ?
    `).run(
      input.name ?? existing.name,
      input.description ?? existing.description,
      input.image ?? existing.image,
      input.sortOrder ?? existing.sort_order,
      now(),
      existing.id,
    );
    const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(existing.id) as Record<string, any>;
    logActivity(db, request, 'category.update', 'category', existing.id, { name: input.name ?? existing.name });
    res.json({ category: serializeCategory(db, row) });
  }));

  router.delete('/categories/:id', asyncRoute((req, res) => {
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT id, name FROM categories WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Category not found.');
    const count = (db.prepare('SELECT COUNT(*) AS count FROM products WHERE category_id = ?').get(existing.id) as { count: number }).count;
    if (count > 0) throw new HttpError(409, `Move or delete ${count} linked product${count === 1 ? '' : 's'} before deleting this category.`);
    db.prepare('DELETE FROM categories WHERE id = ?').run(existing.id);
    logActivity(db, request, 'category.delete', 'category', existing.id, { name: existing.name });
    res.json({ ok: true });
  }));

  router.get('/inventory', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const rows = db.prepare(`
      SELECT p.id, p.name, p.image, p.stock_qty, p.low_stock_threshold, p.is_available, c.name AS category
      FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.stock_qty, p.name
    `).all() as Record<string, any>[];
    res.json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        image: row.image,
        category: row.category,
        stockQty: row.stock_qty,
        lowStockThreshold: row.low_stock_threshold,
        isAvailable: Boolean(row.is_available),
        status: row.stock_qty === 0 ? 'out' : row.stock_qty <= row.low_stock_threshold ? 'low' : 'healthy',
      })),
    });
  }));

  router.get('/inventory/history', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;
    const limit = Math.min(500, Math.max(1, Number(req.query.limit ?? 200)));
    const rows = db.prepare(`
      SELECT a.*, p.name AS product_name FROM inventory_adjustments a
      JOIN products p ON p.id = a.product_id ORDER BY a.created_at DESC LIMIT ?
    `).all(limit) as Record<string, any>[];
    res.json({
      history: rows.map((row) => ({
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        delta: row.delta,
        previousQty: row.previous_qty,
        newQty: row.new_qty,
        reason: row.reason,
        actorName: row.actor_name,
        createdAt: row.created_at,
      })),
    });
  }));

  router.post('/inventory/adjust', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      productId: z.string().min(1),
      variantId: z.string().min(1).nullable().optional(),
      delta: z.number().int().refine((value) => value !== 0, 'Adjustment cannot be zero.'),
      reason: z.string().trim().min(2).max(200),
    }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const product = requireRow(db.prepare('SELECT id, name, stock_qty FROM products WHERE id = ?').get(input.productId) as Record<string, any> | undefined, 'Product not found.');
    const variant = input.variantId ? requireRow(db.prepare('SELECT id, name, stock_qty FROM product_variants WHERE id = ? AND product_id = ?').get(input.variantId, product.id) as Record<string, any> | undefined, 'Variant not found.') : null;
    const previous = variant ? variant.stock_qty : product.stock_qty;
    const nextQty = previous + input.delta;
    if (nextQty < 0) throw new HttpError(400, 'Adjustment would make stock negative.');
    const timestamp = now();
    db.transaction(() => {
      if (variant) db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(nextQty, variant.id);
      else {
        db.prepare('UPDATE products SET stock_qty = ?, is_available = CASE WHEN ? = 0 THEN 0 ELSE is_available END, updated_at = ? WHERE id = ?')
          .run(nextQty, nextQty, timestamp, product.id);
      }
      db.prepare(`
        INSERT INTO inventory_adjustments (id, product_id, variant_id, delta, previous_qty, new_qty, reason, actor_id, actor_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(newId('inv'), product.id, variant?.id ?? null, input.delta, previous, nextQty, input.reason, request.user!.id, request.user!.name, timestamp);
      checkLowStock(db, product.id);
    })();
    logActivity(db, request, 'inventory.adjust', 'product', product.id, { delta: input.delta, reason: input.reason });
    res.json({ ok: true, previousQty: previous, newQty: nextQty });
  }));

  router.get('/promotions', asyncRoute((req, res) => {
    const rows = (req as AppRequest).db.prepare('SELECT * FROM promo_codes ORDER BY created_at DESC').all() as Record<string, any>[];
    res.json({ promotions: rows.map(serializePromo) });
  }));

  router.post('/promotions', asyncRoute((req, res) => {
    const input = parseBody(promoSchema, req.body);
    const request = req as AppRequest;
    const db = request.db;
    const code = input.code.toUpperCase();
    if (db.prepare('SELECT id FROM promo_codes WHERE code = ?').get(code)) throw new HttpError(409, 'That promo code already exists.');
    if (input.type === 'percent' && input.value > 100) throw new HttpError(400, 'Percentage discounts cannot exceed 100%.');
    const id = newId('promo');
    const timestamp = now();
    db.prepare(`
      INSERT INTO promo_codes (id, code, type, value, min_order_amount, starts_at, expires_at, label, active, usage_limit, used_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(id, code, input.type, input.value, input.minOrderAmount, input.startsAt || null, input.expiresAt || null, input.label, input.active ? 1 : 0, input.usageLimit ?? null, timestamp, timestamp);
    const row = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(id) as Record<string, any>;
    logActivity(db, request, 'promotion.create', 'promotion', id, { code });
    res.status(201).json({ promotion: serializePromo(row) });
  }));

  router.patch('/promotions/:id', asyncRoute((req, res) => {
    const input = parseBody(promoSchema.partial(), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Promotion not found.');
    const code = input.code?.toUpperCase() ?? existing.code;
    if (code !== existing.code && db.prepare('SELECT id FROM promo_codes WHERE code = ? AND id <> ?').get(code, existing.id)) throw new HttpError(409, 'That promo code already exists.');
    db.prepare(`
      UPDATE promo_codes SET code = ?, type = ?, value = ?, min_order_amount = ?, starts_at = ?, expires_at = ?,
        label = ?, active = ?, usage_limit = ?, updated_at = ? WHERE id = ?
    `).run(
      code, input.type ?? existing.type, input.value ?? existing.value,
      input.minOrderAmount ?? existing.min_order_amount,
      input.startsAt === undefined ? existing.starts_at : input.startsAt || null,
      input.expiresAt === undefined ? existing.expires_at : input.expiresAt || null,
      input.label ?? existing.label,
      input.active === undefined ? existing.active : input.active ? 1 : 0,
      input.usageLimit === undefined ? existing.usage_limit : input.usageLimit,
      now(), existing.id,
    );
    const row = db.prepare('SELECT * FROM promo_codes WHERE id = ?').get(existing.id) as Record<string, any>;
    logActivity(db, request, 'promotion.update', 'promotion', existing.id, { code });
    res.json({ promotion: serializePromo(row) });
  }));

  router.delete('/promotions/:id', asyncRoute((req, res) => {
    const request = req as AppRequest;
    const db = request.db;
    const existing = requireRow(db.prepare('SELECT id, code FROM promo_codes WHERE id = ?').get(req.params.id) as Record<string, any> | undefined, 'Promotion not found.');
    db.prepare('DELETE FROM promo_codes WHERE id = ?').run(existing.id);
    logActivity(db, request, 'promotion.delete', 'promotion', existing.id, { code: existing.code });
    res.json({ ok: true });
  }));

  router.get('/settings', asyncRoute((req, res) => {
    const row = (req as AppRequest).db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    res.json({ settings: serializeSettings(row) });
  }));

  router.get('/overview', asyncRoute((req, res) => {
    const db = (req as AppRequest).db;

    const kpis = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM orders WHERE status = 'completed') AS total_orders,
        (SELECT COUNT(*) FROM users WHERE role = 'admin') AS total_admins,
        (SELECT COUNT(*) FROM users WHERE role = 'customer') AS total_customers,
        (SELECT COUNT(*) FROM products WHERE stock_qty <= low_stock_threshold) AS low_stock_count
    `).get() as Record<string, any>;

    const revenueSeries = db.prepare(`
      SELECT DATE(created_at) AS day, SUM(total) AS revenue
      FROM orders
      WHERE status = 'completed'
      GROUP BY DAY(created_at)
      ORDER BY day DESC
      LIMIT 30
    `).all() as { day: string; revenue: number }[];

    const recentOrders = db.prepare(`
      SELECT id, code, customer_name, total, payment_status, status, created_at
      FROM orders
      WHERE status = 'completed'
      ORDER BY created_at DESC
      LIMIT 10
    `).all() as Record<string, any>[];

    const lowStockItems = db.prepare(`
      SELECT p.id, p.name, p.stock_qty, p.low_stock_threshold, c.name AS category
      FROM products p JOIN categories c ON c.id = p.category_id
      WHERE p.stock_qty <= p.low_stock_threshold
      ORDER BY p.stock_qty ASC
      LIMIT 10
    `).all() as Record<string, any>[];

    res.json({
      kpis,
      revenueSeries,
      recentOrders,
      lowStockProducts: lowStockItems,
    });
  }));

  router.patch('/settings', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      cafeName: z.string().trim().min(2).max(100).optional(),
      logoUrl: imageSchema.optional(),
      contactEmail: z.string().trim().email().optional(),
      contactPhone: z.string().trim().max(40).optional(),
      address: z.string().trim().max(300).optional(),
      currency: z.string().trim().min(3).max(5).optional(),
      taxRate: z.number().min(0).max(1).optional(),
      orderRules: z.string().max(1000).optional(),
      lowStockThreshold: z.number().int().min(0).max(100).optional(),
    }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const current = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    db.prepare(`
      UPDATE settings SET cafe_name = ?, logo_url = ?, contact_email = ?, contact_phone = ?, address = ?,
        currency = ?, tax_rate = ?, order_rules = ?, low_stock_threshold = ?, updated_at = ? WHERE id = 1
    `).run(
      input.cafeName ?? current.cafe_name,
      input.logoUrl ?? current.logo_url,
      input.contactEmail ?? current.contact_email,
      input.contactPhone ?? current.contact_phone,
      input.address ?? current.address,
      input.currency ?? current.currency,
      input.taxRate ?? current.tax_rate,
      input.orderRules ?? current.order_rules,
      input.lowStockThreshold ?? current.low_stock_threshold,
      now(),
    );
    const row = db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, any>;
    logActivity(db, request, 'settings.update', 'settings', '1', {});
    res.json({ settings: serializeSettings(row) });
  }));

  router.patch('/admin/profile', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      name: z.string().trim().min(2).max(100).optional(),
      email: z.string().trim().email().optional(),
    }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    if (input.email && db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(input.email, request.user?.id)) throw new HttpError(409, 'That email is already taken.');
    db.prepare('UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?')
      .run(input.name ?? request.user?.name, input.email ?? request.user?.email, now(), request.user?.id);
    const user = db.prepare('SELECT id, name, email, phone, role, theme FROM users WHERE id = ?').get(request.user?.id) as PublicUser | undefined;
    logActivity(db, request, 'user.profile.update', 'user', request.user?.id, { name: input.name, email: input.email });
    res.json({ user });
  }));

  router.patch('/admin/password', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      currentPassword: z.string().min(6),
      newPassword: z.string().min(6).max(100),
    }), req.body);
    const request = req as AppRequest;
    const db = request.db;
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(request.user?.id) as { id: string; password_hash: string } | undefined;
    if (!user) throw new HttpError(404, 'User not found.');
    if (!verifyPassword(input.currentPassword, user.password_hash)) throw new HttpError(400, 'Current password is incorrect.');
    const newHash = hashPassword(input.newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(newHash, now(), user.id);
    logActivity(db, request, 'user.password.change', 'user', user.id, {});
    res.json({ ok: true });
  }));

  return router;
}
