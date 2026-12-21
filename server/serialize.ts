import type { Db } from './db';

type Row = Record<string, any>;

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

function normalizeTastingNotes(value: unknown): string {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean).join(', ');
  if (typeof value !== 'string' || !value) return '';
  // Accept legacy JSON-array storage or plain text.
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.map((v) => String(v).trim()).filter(Boolean).join(', ');
  } catch { /* plain text */ }
  return value;
}

export function serializeProduct(db: Db, row: Row): Row {
  const category = db.prepare('SELECT id, name, name_km FROM categories WHERE id = ?').get(row.category_id) as Row | undefined;
  const variants = db.prepare('SELECT id, name, price_delta, stock_qty FROM product_variants WHERE product_id = ? ORDER BY CASE name WHEN \'Small\' THEN 1 WHEN \'Medium\' THEN 2 ELSE 3 END').all(row.id) as Row[];
  const effectivePrice = row.sale_price == null ? row.regular_price : row.sale_price;
  return {
    id: row.id,
    name: row.name,
    nameKm: row.name_km ?? '',
    description: row.description,
    descriptionKm: row.description_km ?? '',
    tastingNotes: normalizeTastingNotes(row.tasting_notes),
    tastingNotesKm: normalizeTastingNotes(row.tasting_notes_km),
    price: effectivePrice,
    regularPrice: row.regular_price,
    salePrice: row.sale_price,
    category: category?.name ?? '',
    categoryNameKm: category?.name_km ?? '',
    categoryId: row.category_id,
    image: row.image,
    isDrink: Boolean(row.is_drink),
    customizable: Boolean(row.customizable),
    temperatures: parseJson<string[]>(row.temperatures, []),
    defaultTemp: row.default_temp,
    caffeineLevel: row.caffeine_level,
    caffeineMg: row.caffeine_mg,
    allergens: parseJson<string[]>(row.allergens, []),
    tags: parseJson<string[]>(row.tags, []),
    popularity: row.popularity,
    isAvailable: Boolean(row.is_available),
    inStock: Boolean(row.is_available) && row.stock_qty > 0,
    stockQty: row.stock_qty,
    lowStockThreshold: row.low_stock_threshold,
    variants: variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      priceDelta: variant.price_delta,
      stockQty: variant.stock_qty,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeCategory(db: Db, row: Row): Row {
  const products = db.prepare('SELECT id, name, name_km, image, regular_price, sale_price, stock_qty FROM products WHERE category_id = ? ORDER BY name').all(row.id) as Row[];
  return {
    id: row.id,
    name: row.name,
    nameKm: row.name_km ?? '',
    description: row.description,
    descriptionKm: row.description_km ?? '',
    image: row.image,
    icon: row.icon ?? '',
    sortOrder: row.sort_order,
    productCount: products.length,
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      nameKm: product.name_km ?? '',
      image: product.image,
      price: product.sale_price == null ? product.regular_price : product.sale_price,
      stockQty: product.stock_qty,
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeOrder(db: Db, row: Row): Row {
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid').all(row.id) as Row[];
  const payment = db.prepare('SELECT * FROM payments WHERE order_id = ?').get(row.id) as Row | undefined;
  const events = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at').all(row.id) as Row[];
  return {
    id: row.id,
    code: row.code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    status: row.status,
    orderType: row.order_type,
    customerName: row.customer_name,
    contact: row.contact,
    customerId: row.customer_id,
    pickupTime: row.pickup_time,
    tableNumber: row.table_number,
    paymentId: payment?.id ?? '',
    paymentMethod: payment?.method ?? 'Counter',
    paymentStatus: payment?.status ?? 'Pending',
    paymentLabel: payment?.label ?? '',
    paidAt: payment?.paid_at ?? null,
    items: items.map((item) => ({
      lineId: item.id,
      itemId: item.product_id,
      name: item.name,
      price: item.unit_price,
      image: item.image,
      quantity: item.quantity,
      options: parseJson<Row>(item.options, {}),
      unitPrice: item.unit_price,
      lineTotal: item.line_total,
      isDrink: Boolean(parseJson<Row>(item.options, {}).isDrink),
      customizable: Boolean(parseJson<Row>(item.options, {}).customizable),
    })),
    subtotal: row.subtotal,
    discount: row.discount,
    promoCode: row.promo_code ?? undefined,
    tax: row.tax,
    taxRate: row.tax_rate,
    total: row.total,
    currency: row.currency,
    timeline: events.map((event) => ({
      from: event.from_status,
      to: event.to_status,
      actor: event.actor_name,
      at: event.created_at,
    })),
  };
}

export function serializeCustomer(db: Db, row: Row): Row {
  const stats = db.prepare(`
    SELECT COUNT(*) AS order_count, COALESCE(SUM(total), 0) AS total_spend, MAX(created_at) AS last_order_at
    FROM orders WHERE customer_id = ?
  `).get(row.id) as Row;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    userId: row.user_id,
    totalOrders: stats.order_count,
    totalSpend: stats.total_spend,
    lastOrderAt: stats.last_order_at,
    createdAt: row.created_at,
  };
}

export function serializePromo(row: Row): Row {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    minOrderAmount: row.min_order_amount,
    startsAt: row.starts_at,
    expiresAt: row.expires_at,
    label: row.label,
    active: Boolean(row.active),
    usageLimit: row.usage_limit,
    usedCount: row.used_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeSettings(row: Row): Row {
  return {
    cafeName: row.cafe_name,
    tagline: row.tagline ?? '',
    logoUrl: row.logo_url,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    address: row.address,
    currency: row.currency,
    taxRate: row.tax_rate,
    orderRules: row.order_rules,
    lowStockThreshold: row.low_stock_threshold,
    maintenanceMode: Boolean(row.maintenance_mode),
    maintenanceMessage: row.maintenance_message ?? '',
    updatedAt: row.updated_at,
  };
}
