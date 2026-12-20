import type { CustomizationOptions, MenuItem } from '../types';

export const PENDING_CART_KEY = 'rr_pending_cart_item';

export type PendingCartItem = {
  item: Pick<MenuItem, 'id' | 'name' | 'price' | 'image' | 'isDrink' | 'customizable' | 'inStock'>;
  options: CustomizationOptions;
  quantity: number;
  mode: 'add' | 'edit';
  editingLineId?: string | null;
};

export function savePendingCartItem(payload: PendingCartItem) {
  sessionStorage.setItem(PENDING_CART_KEY, JSON.stringify(payload));
}

export function loadPendingCartItem(): PendingCartItem | null {
  try {
    const raw = sessionStorage.getItem(PENDING_CART_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingCartItem;
  } catch {
    return null;
  }
}

export function clearPendingCartItem() {
  sessionStorage.removeItem(PENDING_CART_KEY);
}
