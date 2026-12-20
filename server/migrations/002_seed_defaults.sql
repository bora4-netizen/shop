INSERT OR IGNORE INTO settings (
  id, cafe_name, logo_url, contact_email, contact_phone, address,
  currency, tax_rate, order_rules, low_stock_threshold, updated_at
) VALUES (
  1, 'Roast & Ritual', '', 'hello@roastandritual.co', '', '',
  'USD', 0.1, 'Payment is verified before an order enters the queue.', 5, datetime('now')
);

CREATE INDEX IF NOT EXISTS idx_notifications_entity ON notifications(type, entity_id, read_at);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO promo_codes (id, code, type, value, min_order_amount, starts_at, expires_at, label, active, usage_limit, used_count, created_at, updated_at)
VALUES
  ('promo_first10', 'FIRST10', 'percent', 10, 0, NULL, NULL, '10% off your order', 1, NULL, 0, datetime('now'), datetime('now')),
  ('promo_coffee5', 'COFFEE5', 'fixed', 5, 15, NULL, NULL, '$5 off orders over $15', 1, NULL, 0, datetime('now'), datetime('now'));
