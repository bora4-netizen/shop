import type { CartItem, CustomizationOptions, MenuItem } from './types';
import i18n from './i18n';

function tr(key: string, options?: Record<string, unknown>): string {
  return options ? String(i18n.t(key, options)) : String(i18n.t(key));
}

export function currentLanguage(): 'en' | 'km' {
  const lng = i18n.resolvedLanguage || i18n.language;
  return lng?.startsWith('km') ? 'km' : 'en';
}

export function currentLocale(): string {
  return currentLanguage() === 'km' ? 'km-KH' : 'en-US';
}

export function localizedText(km: string | undefined | null, en: string): string {
  return currentLanguage() === 'km' && km && km.trim() ? km.trim() : en;
}

export function productName(item: Pick<MenuItem, 'name' | 'nameKm'>): string {
  return localizedText(item.nameKm, item.name);
}

export function productDescription(item: Pick<MenuItem, 'description' | 'descriptionKm'>): string {
  return localizedText(item.descriptionKm, item.description);
}

export function productTastingNotes(item: Pick<MenuItem, 'tastingNotes' | 'tastingNotesKm'>): string {
  return localizedText(item.tastingNotesKm, item.tastingNotes);
}

export function productCategory(item: Pick<MenuItem, 'category' | 'categoryNameKm'>): string {
  return localizedText(item.categoryNameKm, item.category);
}

export function categoryName(category: { name: string; nameKm?: string }): string {
  return localizedText(category.nameKm, category.name);
}

const OPTION_KEYS: Record<string, Record<string, string>> = {
  size: { Small: 'option_small', Medium: 'option_medium', Large: 'option_large' },
  temperature: { Hot: 'option_hot', Iced: 'option_iced' },
  milk: { Whole: 'option_milk_whole', Skim: 'option_milk_skim', Oat: 'option_milk_oat', Almond: 'option_milk_almond', Soy: 'option_milk_soy' },
  caffeine: { None: 'caffeine_none', Low: 'caffeine_low', Medium: 'caffeine_medium', High: 'caffeine_high' },
  addon: {
    'Extra Espresso Shot': 'addon_extra_espresso_shot',
    'Vanilla Syrup': 'addon_vanilla_syrup',
    'Caramel Drizzle': 'addon_caramel_drizzle',
    'Whipped Cream': 'addon_whipped_cream',
  },
};

const ALLERGEN_KEYS: Record<string, string> = {
  Milk: 'allergen_milk',
  Oats: 'allergen_oats',
  Wheat: 'allergen_wheat',
  Eggs: 'allergen_eggs',
  Butter: 'allergen_butter',
  'Tree Nuts': 'allergen_tree_nuts',
};

const TAG_KEYS: Record<string, string> = {
  'Best Seller': 'tag_best_seller',
  Vegan: 'tag_vegan',
  'Dairy-Free': 'tag_dairy_free',
  'Gluten-Free': 'tag_gluten_free',
  Iced: 'tag_iced',
  Hot: 'tag_hot',
};

const ORDER_STATUS_KEYS: Record<string, string> = {
  'New Order': 'order_status_new',
  Confirmed: 'order_status_confirmed',
  Preparing: 'order_status_preparing',
  'Ready for Pickup': 'order_status_ready',
  Completed: 'order_status_completed',
  Cancelled: 'order_status_cancelled',
};

export function optionLabel(group: 'size' | 'temperature' | 'milk' | 'caffeine' | 'addon', value: string): string {
  const key = OPTION_KEYS[group]?.[value];
  return key ? tr(key) : value;
}

export function sweetnessLabel(value: string): string {
  return value === '0%' ? tr('option_unsweetened') : value;
}

export function tagLabel(tag: string): string {
  const key = TAG_KEYS[tag];
  return key ? tr(key) : tag;
}

export function allergenLabel(allergen: string): string {
  const key = ALLERGEN_KEYS[allergen];
  return key ? tr(key) : allergen;
}

export function orderStatusLabel(status: string): string {
  const key = ORDER_STATUS_KEYS[status];
  return key ? tr(key) : status;
}

export function paymentMethodLabel(method: string): string {
  if (method === 'QR') return tr('payment_qr');
  if (method === 'Card') return tr('payment_card');
  return tr('payment_counter');
}

export function paymentStatusLabel(status: string): string {
  if (status === 'Paid') return tr('payment_paid');
  if (status === 'Pending') return tr('payment_pending');
  return tr('payment_failed');
}

export function orderTypeLabel(type: string): string {
  return type === 'Dine-In' ? tr('order_type_dine_in') : tr('order_type_pickup');
}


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

export function formatPrice(n: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat(currentLocale(), {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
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
  return d.toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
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
    return { isOpen: true, label: tr('status_open_now'), detail: tr('status_closes_at', { time: closeLabel }) };
  }
  // before open today
  if (hour < openHour) {
    return { isOpen: false, label: tr('status_closed'), detail: tr('status_opens_at', { time: openLabel }) };
  }
  // after close - next day
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const tDay = tomorrow.getDay();
  const tWeekend = tDay === 0 || tDay === 6;
  const nextOpen = tWeekend ? '8:00 AM' : '7:00 AM';
  return { isOpen: false, label: tr('status_closed'), detail: tr('status_opens_tomorrow', { time: nextOpen }) };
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
    parts.push(optionLabel('size', item.options.size));
    parts.push(optionLabel('temperature', item.options.temperature));
    parts.push(`${optionLabel('milk', item.options.milk)} ${tr('option_milk_suffix')}`.trim());
    if (item.options.sweetness !== '50%') parts.push(tr('option_sweetness_value', { value: sweetnessLabel(item.options.sweetness) }));
    if (item.options.addons.length) parts.push(...item.options.addons.map((addon) => optionLabel('addon', addon)));
  }
  if (item.options.specialInstructions.trim()) parts.push(`${tr('option_note')}: ${item.options.specialInstructions.trim()}`);
  return parts;
}
