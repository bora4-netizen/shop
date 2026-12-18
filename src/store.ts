import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SEED_PRODUCTS } from './data/menu';
import type { CartItem, CustomizationOptions, MenuItem, Order, OrderStatus, PaymentRecord, Product, PromoCode, Toast } from './types';
import { calcUnitPrice } from './utils';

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
  adminAuthed: boolean;
  adminTab: AdminTab;

  // cart actions
  addToCart: (item: MenuItem, options: CustomizationOptions, quantity: number) => void;
  updateCartQuantity: (lineId: string, quantity: number) => void;
  removeFromCart: (lineId: string) => void;
  clearCart: () => void;
  updateCartLine: (lineId: string, options: CustomizationOptions, quantity: number) => void;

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
  adminLogin: (pin: string) => boolean;
  adminLogout: () => void;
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

      adminAuthed: false,
      adminTab: 'overview',

      addToCart: (item, options, quantity) => {
        if (!item.inStock) {
          get().addToast('This item is currently out of stock.', 'error');
          return;
        }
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
      },

      updateCartQuantity: (lineId, quantity) => {
        if (quantity <= 0) {
          set({ cart: get().cart.filter((c) => c.lineId !== lineId) });
          return;
        }
        set({
          cart: get().cart.map((c) =>
            c.lineId === lineId ? { ...c, quantity: Math.min(20, quantity) } : c,
          ),
        });
      },

      removeFromCart: (lineId) => {
        const item = get().cart.find((c) => c.lineId === lineId);
        set({ cart: get().cart.filter((c) => c.lineId !== lineId) });
        if (item) get().addToast(`Removed ${item.name} from cart`, 'info');
      },

      clearCart: () => {
        set({ cart: [], appliedPromo: null });
      },

      updateCartLine: (lineId, options, quantity) => {
        const line = get().cart.find((c) => c.lineId === lineId);
        if (!line) return;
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

      adminLogin: (pin) => {
        const ok = pin.trim() === '1234';
        if (ok) {
          set({ adminAuthed: true, adminTab: 'overview' });
          get().addToast('Welcome to the admin dashboard');
        }
        return ok;
      },
      adminLogout: () => {
        set({ adminAuthed: false });
        get().addToast('Logged out of admin', 'info');
      },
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
