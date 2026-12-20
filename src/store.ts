import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_PRODUCTS } from './data/menu';
import type { CartItem, CustomizationOptions, MenuItem, Order, OrderStatus, PaymentRecord, Product, PromoCode, Toast } from './types';
import { calcUnitPrice } from './utils';
import { useAuthStore } from './auth/authStore';
import { clearPendingCartItem, loadPendingCartItem, savePendingCartItem } from './cart/pendingCart';
import { deleteCartItem, patchCartItem, postCartItem, ApiError } from './cart/cartApi';

export const PROMO_CODES: PromoCode[] = [
  { code: 'FIRST10', type: 'percent', value: 10, label: '10% off your order' },
  { code: 'COFFEE5', type: 'flat', value: 5, minSubtotal: 15, label: '$5 off orders over $15' },
];

function optionsKey(itemId: string, options: CustomizationOptions) {
  return JSON.stringify({
    itemId,
    size: options.size,
    temperature: options.temperature,
    milk: options.milk,
    sweetness: options.sweetness,
    addons: [...options.addons].sort(),
    note: options.specialInstructions.trim(),
  });
}

function isAuthenticated() {
  return !!useAuthStore.getState().user;
}

function redirectToLoginForCart() {
  window.location.hash = '#/login?redirect=/&intent=add-to-cart';
}

function makeLineId() {
  return `line_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export type AdminTab = 'overview' | 'products' | 'orders';

interface StoreState {
  products: Product[];
  cart: CartItem[];
  favorites: string[];
  orders: Order[];
  payments: PaymentRecord[];
  appliedPromo: PromoCode | null;

  // UI
  cartOpen: boolean;
  mobileNavOpen: boolean;
  activeModalItem: MenuItem | null;
  editingLineId: string | null;
  checkoutOpen: boolean;
  orderTrackerOpen: boolean;
  trackingOrderId: string | null;
  favoritesOnly: boolean;
  toasts: Toast[];

  // Admin UI
  adminTab: AdminTab;

  // cart actions
  addToCart: (item: MenuItem, options: CustomizationOptions, quantity: number) => boolean;
  updateCartQuantity: (lineId: string, quantity: number) => Promise<boolean>;
  removeFromCart: (lineId: string) => Promise<boolean>;
  clearCart: () => void;
  updateCartLine: (lineId: string, options: CustomizationOptions, quantity: number) => Promise<boolean>;
  requireCartAuth: (pending: { item: MenuItem; options: CustomizationOptions; quantity: number; mode: 'add' | 'edit'; editingLineId?: string | null }) => boolean;
  resumePendingCartItem: () => { resumed: boolean; itemName?: string };

  // promo
  applyPromo: (code: string) => { ok: boolean; message: string };
  removePromo: () => void;

  // favorites
  toggleFavorite: (itemId: string) => void;

  // orders / payments
  placeOrder: (order: Order, payment: PaymentRecord) => void;
  advanceOrderStatus: (orderId: string) => void;
  markOrderPaid: (orderId: string) => void;
  reorderItems: (items: CartItem[]) => void;

  // products (admin)
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  toggleProductStock: (productId: string) => void;

  // ui actions
  setCartOpen: (v: boolean) => void;
  setMobileNavOpen: (v: boolean) => void;
  openItemModal: (item: MenuItem, editingLineId?: string | null) => void;
  closeItemModal: () => void;
  setCheckoutOpen: (v: boolean) => void;
  openOrderTracker: (orderId?: string | null) => void;
  closeOrderTracker: () => void;
  setFavoritesOnly: (v: boolean) => void;
  addToast: (message: string, tone?: Toast['tone']) => void;
  removeToast: (id: string) => void;

  // admin
  setAdminTab: (tab: AdminTab) => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      products: SEED_PRODUCTS,
      cart: [],
      favorites: [],
      orders: [],
      payments: [],
      appliedPromo: null,

      cartOpen: false,
      mobileNavOpen: false,
      activeModalItem: null,
      editingLineId: null,
      checkoutOpen: false,
      orderTrackerOpen: false,
      trackingOrderId: null,
      favoritesOnly: false,
      toasts: [],

      adminTab: 'overview',

      requireCartAuth: (pending) => {
        if (isAuthenticated()) return true;
        savePendingCartItem({
          item: {
            id: pending.item.id,
            name: pending.item.name,
            price: pending.item.price,
            image: pending.item.image,
            isDrink: pending.item.isDrink,
            customizable: pending.item.customizable,
            inStock: pending.item.inStock,
          },
          options: pending.options,
          quantity: pending.quantity,
          mode: pending.mode,
          editingLineId: pending.editingLineId ?? null,
        });
        get().addToast('Please sign in to add items to your bag.', 'info');
        redirectToLoginForCart();
        return false;
      },

      addToCart: (item, options, quantity) => {
        if (!item.inStock) {
          get().addToast('This item is currently out of stock.', 'error');
          return false;
        }
        if (!isAuthenticated()) {
          get().requireCartAuth({ item, options, quantity, mode: 'add' });
          return false;
        }
        // Protected cart mutation (mock endpoint enforces auth; returns 401 when missing)
        void postCartItem({ itemId: item.id, options, quantity }).catch((e) => {
          if (e instanceof ApiError && e.status === 401) {
            get().requireCartAuth({ item, options, quantity, mode: 'add' });
          }
        });
        const key = optionsKey(item.id, options);
        const unitPrice = calcUnitPrice(item, options);
        const existing = get().cart.find((c) => optionsKey(c.itemId, c.options) === key);
        if (existing) {
          set({
            cart: get().cart.map((c) =>
              c.lineId === existing.lineId
                ? { ...c, quantity: Math.min(20, c.quantity + quantity) }
                : c,
            ),
          });
        } else {
          const line: CartItem = {
            lineId: makeLineId(),
            itemId: item.id,
            name: item.name,
            price: item.price,
            image: item.image,
            quantity: Math.min(20, quantity),
            isDrink: item.isDrink,
            customizable: item.customizable,
            options,
            unitPrice,
          };
          set({ cart: [...get().cart, line] });
        }
        get().addToast(`Added ${item.name} to cart`);
        return true;
      },

      updateCartQuantity: async (lineId, quantity) => {
        if (!isAuthenticated()) {
          get().addToast('Please sign in to update your bag.', 'info');
          redirectToLoginForCart();
          return false;
        }
        try {
          if (quantity <= 0) await deleteCartItem(lineId);
          else await patchCartItem(lineId, { quantity });
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) { redirectToLoginForCart(); return false; }
        }
        if (quantity <= 0) {
          set({ cart: get().cart.filter((c) => c.lineId !== lineId) });
          return true;
        }
        set({
          cart: get().cart.map((c) =>
            c.lineId === lineId ? { ...c, quantity: Math.min(20, quantity) } : c,
          ),
        });
        return true;
      },

      removeFromCart: async (lineId) => {
        if (!isAuthenticated()) {
          get().addToast('Please sign in to update your bag.', 'info');
          redirectToLoginForCart();
          return false;
        }
        const item = get().cart.find((c) => c.lineId === lineId);
        try { await deleteCartItem(lineId); } catch (e) { if (e instanceof ApiError && e.status === 401) { redirectToLoginForCart(); return false; } }
        set({ cart: get().cart.filter((c) => c.lineId !== lineId) });
        if (item) get().addToast(`Removed ${item.name} from cart`, 'info');
        return true;
      },

      clearCart: () => {
        set({ cart: [], appliedPromo: null });
      },

      updateCartLine: async (lineId, options, quantity) => {
        if (!isAuthenticated()) {
          const line = get().cart.find((c) => c.lineId === lineId);
          if (line) {
            const product = get().products.find((p) => p.id === line.itemId);
            if (product) get().requireCartAuth({ item: product, options, quantity, mode: 'edit', editingLineId: lineId });
          }
          return false;
        }
        const line = get().cart.find((c) => c.lineId === lineId);
        if (!line) return false;
        try { await patchCartItem(lineId, { options, quantity }); } catch (e) { if (e instanceof ApiError && e.status === 401) { redirectToLoginForCart(); return false; } }
        const unitPrice = calcUnitPrice({ price: line.price, isDrink: line.isDrink, customizable: line.customizable } as MenuItem, options);
        const newKey = optionsKey(line.itemId, options);
        const other = get().cart.find((c) => c.lineId !== lineId && optionsKey(c.itemId, c.options) === newKey);
        if (other) {
          set({
            cart: get()
              .cart.filter((c) => c.lineId !== lineId)
              .map((c) =>
                c.lineId === other.lineId
                  ? { ...c, quantity: Math.min(20, c.quantity + quantity), unitPrice, options }
                  : c,
              ),
          });
        } else {
          set({
            cart: get().cart.map((c) =>
              c.lineId === lineId ? { ...c, options, quantity: Math.min(20, quantity), unitPrice } : c,
            ),
          });
        }
        get().addToast('Cart item updated');
        return true;
      },

      resumePendingCartItem: () => {
        const pending = loadPendingCartItem();
        if (!pending) return { resumed: false };
        if (!isAuthenticated()) return { resumed: false };
        const product = get().products.find((p) => p.id === pending.item.id);
        if (!product || !product.inStock) {
          clearPendingCartItem();
          get().addToast('That item is no longer available.', 'error');
          return { resumed: false };
        }
        // If it was an edit and the line still exists, update it; otherwise add.
        if (pending.mode === 'edit' && pending.editingLineId && get().cart.some((c) => c.lineId === pending.editingLineId)) {
          void get().updateCartLine(pending.editingLineId, pending.options, pending.quantity);
          clearPendingCartItem();
          return { resumed: true, itemName: product.name };
        }
        // Reuse internal add logic by calling addToCart now that user is authed
        clearPendingCartItem();
        const key = optionsKey(product.id, pending.options);
        const unitPrice = calcUnitPrice(product, pending.options);
        const existing = get().cart.find((c) => optionsKey(c.itemId, c.options) === key);
        void postCartItem({ itemId: product.id, options: pending.options, quantity: pending.quantity }).catch(() => {});
        if (existing) {
          set({
            cart: get().cart.map((c) =>
              c.lineId === existing.lineId ? { ...c, quantity: Math.min(20, c.quantity + pending.quantity) } : c,
            ),
          });
        } else {
          const line: CartItem = {
            lineId: makeLineId(),
            itemId: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            quantity: Math.min(20, pending.quantity),
            isDrink: product.isDrink,
            customizable: product.customizable,
            options: pending.options,
            unitPrice,
          };
          set({ cart: [...get().cart, line] });
        }
        get().addToast(`Signed in — added ${product.name} to your cart`);
        return { resumed: true, itemName: product.name };
      },

      applyPromo: (code) => {
        const normalized = code.trim().toUpperCase();
        const promo = PROMO_CODES.find((p) => p.code === normalized);
        if (!promo) return { ok: false, message: 'That code is not valid. Try FIRST10 or COFFEE5.' };
        const subtotal = get().cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0);
        if (promo.minSubtotal && subtotal < promo.minSubtotal) {
          return { ok: false, message: `This code requires a subtotal of $${promo.minSubtotal.toFixed(2)} or more.` };
        }
        set({ appliedPromo: promo });
        return { ok: true, message: `Promo applied: ${promo.label}.` };
      },

      removePromo: () => set({ appliedPromo: null }),

      toggleFavorite: (itemId) => {
        const favs = get().favorites;
        if (favs.includes(itemId)) {
          set({ favorites: favs.filter((id) => id !== itemId) });
          get().addToast('Removed from favorites', 'info');
        } else {
          set({ favorites: [...favs, itemId] });
          get().addToast('Saved to favorites');
        }
      },

      placeOrder: (order, payment) => {
        set({
          orders: [order, ...get().orders],
          payments: [payment, ...get().payments],
          cart: [],
          appliedPromo: null,
        });
      },

      advanceOrderStatus: (orderId) => {
        const stages: OrderStatus[] = ['Order Received', 'Brewing / Preparing', 'Ready for Pickup', 'Completed'];
        set({
          orders: get().orders.map((o) => {
            if (o.id !== orderId) return o;
            const idx = stages.indexOf(o.status);
            const next = stages[Math.min(stages.length - 1, idx + 1)];
            return { ...o, status: next };
          }),
        });
      },

      markOrderPaid: (orderId) => {
        const order = get().orders.find((o) => o.id === orderId);
        if (!order) return;
        const now = new Date().toISOString();
        set({
          orders: get().orders.map((o) => o.id === orderId ? { ...o, paymentStatus: 'Paid' } : o),
          payments: get().payments.map((p) => p.paymentId === order.paymentId ? { ...p, status: 'Paid', paidAt: now } : p),
        });
        get().addToast(`Payment ${order.paymentId} marked as paid`);
      },

      reorderItems: (items) => {
        let cart = [...get().cart];
        for (const line of items) {
          // ensure product still exists and is in stock
          const product = get().products.find((p) => p.id === line.itemId);
          if (product && !product.inStock) continue;
          const key = optionsKey(line.itemId, line.options);
          const existing = cart.find((c) => optionsKey(c.itemId, c.options) === key);
          if (existing) {
            cart = cart.map((c) =>
              c.lineId === existing.lineId ? { ...c, quantity: Math.min(20, c.quantity + line.quantity) } : c,
            );
          } else {
            cart.push({ ...line, lineId: makeLineId() });
          }
        }
        set({ cart });
        get().addToast(`Added ${items.length} item${items.length === 1 ? '' : 's'} to cart from your past order`);
      },

      addProduct: (product) => {
        set({ products: [product, ...get().products] });
        get().addToast(`"${product.name}" added to menu`);
      },
      updateProduct: (product) => {
        set({ products: get().products.map((p) => (p.id === product.id ? product : p)) });
        get().addToast(`"${product.name}" updated`);
      },
      deleteProduct: (productId) => {
        const p = get().products.find((x) => x.id === productId);
        set({ products: get().products.filter((x) => x.id !== productId) });
        get().addToast(p ? `"${p.name}" deleted from menu` : 'Product deleted', 'info');
      },
      toggleProductStock: (productId) => {
        const p = get().products.find((x) => x.id === productId);
        set({
          products: get().products.map((x) => (x.id === productId ? { ...x, inStock: !x.inStock } : x)),
        });
        if (p) get().addToast(`"${p.name}" marked ${!p.inStock ? 'In Stock' : 'Out of Stock'}`, 'info');
      },

      setCartOpen: (v) => set({ cartOpen: v }),
      setMobileNavOpen: (v) => set({ mobileNavOpen: v }),
      openItemModal: (item, editingLineId = null) => set({ activeModalItem: item, editingLineId }),
      closeItemModal: () => set({ activeModalItem: null, editingLineId: null }),
      setCheckoutOpen: (v) => set({ checkoutOpen: v }),
      openOrderTracker: (orderId = null) => {
        const target = orderId ?? get().orders[0]?.id ?? null;
        set({ orderTrackerOpen: true, trackingOrderId: target, cartOpen: false, checkoutOpen: false });
      },
      closeOrderTracker: () => set({ orderTrackerOpen: false }),
      setFavoritesOnly: (v) => set({ favoritesOnly: v }),
      addToast: (message, tone = 'success') => {
        const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        set({ toasts: [...get().toasts, { id, message, tone }] });
        window.setTimeout(() => {
          set({ toasts: get().toasts.filter((t) => t.id !== id) });
        }, 3000);
      },
      removeToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

      setAdminTab: (tab) => set({ adminTab: tab }),
    }),
    {
      name: 'roast-ritual-store-v2',
      partialize: (state) => ({
        products: state.products,
        cart: state.cart,
        favorites: state.favorites,
        orders: state.orders,
        payments: state.payments,
        appliedPromo: state.appliedPromo,
      }),
    },
  ),
);
