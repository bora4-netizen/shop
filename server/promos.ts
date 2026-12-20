import type { Db } from './db';
import { HttpError } from './http';

type PromoRow = Record<string, any>;

function boundary(value: string, end: boolean): number {
  const date = new Date(value.length === 10 ? `${value}T${end ? '23:59:59.999' : '00:00:00.000'}` : value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

export function evaluatePromo(db: Db, rawCode: string, subtotal: number): { promo: PromoRow; discount: number } | null {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;
  const promo = db.prepare('SELECT * FROM promo_codes WHERE code = ?').get(code) as PromoRow | undefined;
  if (!promo || !promo.active) throw new HttpError(400, 'That promo code is not active.');
  const current = Date.now();
  if (promo.starts_at && boundary(promo.starts_at, false) > current) throw new HttpError(400, 'This promo code has not started yet.');
  if (promo.expires_at && boundary(promo.expires_at, true) < current) throw new HttpError(400, 'This promo code has expired.');
  if (promo.min_order_amount && subtotal < promo.min_order_amount) {
    throw new HttpError(400, `This code requires a $${Number(promo.min_order_amount).toFixed(2)} minimum order.`);
  }
  if (promo.usage_limit != null && promo.used_count >= promo.usage_limit) {
    throw new HttpError(400, 'This promo code has reached its usage limit.');
  }
  const discount = promo.type === 'percent'
    ? Math.min(subtotal, (subtotal * promo.value) / 100)
    : Math.min(subtotal, promo.value);
  return { promo, discount: Math.round(discount * 100) / 100 };
}
