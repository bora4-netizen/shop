import type { CartItem, CustomizationOptions, MenuItem } from './types';

export const TAX_RATE = 0.1;

export const SIZE_PRICES: Record<string, number> = {
  Small: 0,
  Medium: 0.75,
  Large: 1.25,
};

export const MILK_PRICES: Record<string, number> = {
  Whole: 0,
  Skim: 0,
  Oat: 0.6,
  Almond: 0.6,
  Soy: 0.5,
};

export const ADDON_PRICES: Record<string, number> = {
  'Extra Espresso Shot': 1.0,
  'Vanilla Syrup': 0.5,
  'Caramel Drizzle': 0.5,
  'Whipped Cream': 0.5,
};

export const ADDON_OPTIONS = Object.keys(ADDON_PRICES);

export function calcUnitPrice(item: Pick<MenuItem, 'price' | 'isDrink' | 'customizable'>, options: CustomizationOptions): number {
  let total = item.price;
  if (item.isDrink) {
    total += SIZE_PRICES[options.size] ?? 0;
  }
  if (item.isDrink && item.customizable !== false) {
    total += MILK_PRICES[options.milk] ?? 0;
    for (const a of options.addons) total += ADDON_PRICES[a] ?? 0;
  }
  return Math.round(total * 100) / 100;
}

export function formatPrice(n: number): string {
  return `$${n.toFixed(2)}`;
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((s, i) => s + i.quantity, 0);
}

export function cartSubtotal(items: CartItem[]): number {
  return items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
}

export function computeDiscount(subtotal: number, promo: { type: 'percent' | 'flat'; value: number; minSubtotal?: number } | null): number {
  if (!promo) return 0;
  if (promo.minSubtotal && subtotal < promo.minSubtotal) return 0;
  if (promo.type === 'percent') return Math.min(subtotal, (subtotal * promo.value) / 100);
  return Math.min(subtotal, promo.value);
}

export function makeOrderCode(): string {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `RR-${n}`;
}

export function makePaymentId(): string {
  const n = Math.floor(10000 + Math.random() * 90000);
  return `PAY-${n}`;
}

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getPickupSlots(): string[] {
  // 7:00 AM - 7:00 PM, 15-min intervals
  const slots: string[] = ['ASAP (~10–15 mins)'];
  const now = new Date();
  const start = new Date(now);
  start.setHours(7, 0, 0, 0);
  const end = new Date(now);
  end.setHours(19, 0, 0, 0);

  // round up to next 15 min from now + 15 min buffer
  const earliest = new Date(now.getTime() + 15 * 60000);
  const minutes = earliest.getMinutes();
  const rounded = Math.ceil(minutes / 15) * 15;
  earliest.setMinutes(rounded, 0, 0);

  const cursor = new Date(Math.max(earliest.getTime(), start.getTime()));
  // align to 15
  const m = cursor.getMinutes();
  cursor.setMinutes(Math.ceil(m / 15) * 15, 0, 0);

  while (cursor <= end) {
    if (cursor > now) {
      slots.push(formatTime(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + 15);
  }
  // If it's outside hours, still show a few next-day-ish generic slots
  if (slots.length === 1) {
    // provide default slots for demo
    ['7:00 AM', '7:15 AM', '7:30 AM', '7:45 AM', '8:00 AM', '8:15 AM', '8:30 AM', '8:45 AM'].forEach((s) => slots.push(s));
  }
  return slots;
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export interface OpenStatus {
  isOpen: boolean;
  label: string;
  detail: string;
}

export function getOpenStatus(now: Date = new Date()): OpenStatus {
  const day = now.getDay(); // 0 Sun
  const hour = now.getHours() + now.getMinutes() / 60;
  // Hours: Mon-Fri 7am-7pm, Sat-Sun 8am-6pm
  const isWeekend = day === 0 || day === 6;
  const openHour = isWeekend ? 8 : 7;
  const closeHour = isWeekend ? 18 : 19;
  const isOpen = hour >= openHour && hour < closeHour;

  const openLabel = isWeekend ? '8:00 AM' : '7:00 AM';
  const closeLabel = isWeekend ? '6:00 PM' : '7:00 PM';

  if (isOpen) {
    return { isOpen: true, label: 'Open Now', detail: `Closes at ${closeLabel}` };
  }
  // before open today
  if (hour < openHour) {
    return { isOpen: false, label: 'Closed', detail: `Opens at ${openLabel}` };
  }
  // after close - next day
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tDay = tomorrow.getDay();
  const tWeekend = tDay === 0 || tDay === 6;
  const nextOpen = tWeekend ? '8:00 AM' : '7:00 AM';
  return { isOpen: false, label: 'Closed', detail: `Opens at ${nextOpen} tomorrow` };
}

export function defaultOptionsFor(item: MenuItem): CustomizationOptions {
  return {
    size: 'Small',
    temperature: item.defaultTemp ?? (item.isDrink ? 'Hot' : 'Hot'),
    milk: 'Whole',
    sweetness: '50%',
    addons: [],
    specialInstructions: '',
  };
}

export function describeOptions(item: CartItem): string[] {
  const parts: string[] = [];
  if (item.isDrink) {
    parts.push(item.options.size);
    parts.push(item.options.temperature);
    parts.push(`${item.options.milk} milk`);
    if (item.options.sweetness !== '50%') parts.push(`${item.options.sweetness} sweet`);
    if (item.options.addons.length) parts.push(...item.options.addons);
  }
  if (item.options.specialInstructions.trim()) parts.push(`Note: ${item.options.specialInstructions.trim()}`);
  return parts;
}
