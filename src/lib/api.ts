import type { CartItem, CustomizationOptions, Order, Product } from '../types';

export type ApiRow = Record<string, any>;

export interface ApiProduct extends Product {
  regularPrice: number;
  salePrice: number | null;
  stockQty: number;
  lowStockThreshold: number;
  categoryId: string;
  isAvailable: boolean;
  variants: { id: string; name: string; priceDelta: number; stockQty: number }[];
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const hasBody = init.body != null;
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    const body = await response.json().catch(() => null) as { error?: unknown } | null;
    if (typeof body?.error === 'string') message = body.error;
    throw new ApiError(response.status, message);
  }

  return response.json() as Promise<T>;
}

function query(params: Record<string, unknown> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export interface CreateOrderInput {
  idempotencyKey: string;
  customerName: string;
  contact: string;
  orderType: 'Pickup' | 'Dine-In';
  pickupTime: string;
  tableNumber?: string;
  paymentMethod: 'QR' | 'Card' | 'Counter';
  promoCode?: string;
  items: {
    productId: string;
    variantName?: string;
    quantity: number;
    options: CustomizationOptions;
  }[];
}

export const api = {
  getCatalog() {
    return apiFetch<{ settings: ApiRow; categories: ApiRow[]; products: ApiProduct[] }>('/api/catalog');
  },
  getSettings() {
    return apiFetch<{ settings: ApiRow }>('/api/settings');
  },
  validatePromo(code: string, subtotal: number) {
    return apiFetch<{ promo: { code: string; label: string; type: 'percent' | 'fixed'; value: number } | null; discount: number }>(
      `/api/promo/validate${query({ code, subtotal })}`,
    );
  },
  createOrder(input: CreateOrderInput) {
    return apiFetch<{ order: Order; reused: boolean }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },
  getMyOrders() {
    return apiFetch<{ orders: Order[] }>('/api/orders/mine');
  },
  migrateLegacy() {
    return apiFetch<{ imported: ApiRow }>('/api/migrate/legacy', { method: 'POST' });
  },
};

export const adminApi = {
  overview(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/overview${query(params)}`);
  },
  analytics(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/analytics${query(params)}`);
  },
  reports(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/reports${query(params)}`);
  },
  reportFileUrl(params: Record<string, unknown>) {
    return `/api/admin/reports/export${query(params)}`;
  },
  products() {
    return apiFetch<{ products: ApiProduct[] }>('/api/admin/products');
  },
  createProduct(payload: ApiRow) {
    return apiFetch<{ product: ApiProduct }>('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateProduct(id: string, payload: ApiRow) {
    return apiFetch<{ product: ApiProduct }>(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  setProductAvailability(id: string, isAvailable: boolean) {
    return apiFetch<{ ok: true }>(`/api/admin/products/${encodeURIComponent(id)}/availability`, { method: 'PATCH', body: JSON.stringify({ isAvailable }) });
  },
  deleteProduct(id: string) {
    return apiFetch<{ ok: true }>(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  categories() {
    return apiFetch<{ categories: ApiRow[] }>('/api/admin/categories');
  },
  createCategory(payload: ApiRow) {
    return apiFetch<{ category: ApiRow }>('/api/admin/categories', { method: 'POST', body: JSON.stringify(payload) });
  },
  updateCategory(id: string, payload: ApiRow) {
    return apiFetch<{ category: ApiRow }>(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deleteCategory(id: string) {
    return apiFetch<{ ok: true }>(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  inventory(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/inventory${query(params)}`);
  },
  inventoryHistory(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/inventory/history${query(params)}`);
  },
  adjustInventory(payload: ApiRow) {
    return apiFetch<ApiRow>('/api/admin/inventory/adjust', { method: 'POST', body: JSON.stringify(payload) });
  },
  promotions() {
    return apiFetch<{ promotions: ApiRow[] }>('/api/admin/promotions');
  },
  createPromotion(payload: ApiRow) {
    return apiFetch<{ promotion: ApiRow }>('/api/admin/promotions', { method: 'POST', body: JSON.stringify(payload) });
  },
  updatePromotion(id: string, payload: ApiRow) {
    return apiFetch<{ promotion: ApiRow }>(`/api/admin/promotions/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) });
  },
  deletePromotion(id: string) {
    return apiFetch<{ ok: true }>(`/api/admin/promotions/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  settings() {
    return apiFetch<{ settings: ApiRow }>('/api/admin/settings');
  },
  updateSettings(payload: ApiRow) {
    return apiFetch<{ settings: ApiRow }>('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(payload) });
  },
  updateAdminProfile(payload: { name: string; email: string }) {
    return apiFetch<{ user: { id: string; name: string; email: string } }>('/api/admin/admin/profile', { method: 'PATCH', body: JSON.stringify(payload) });
  },
  updateAdminPassword(payload: { currentPassword: string; newPassword: string }) {
    return apiFetch<{ ok: true }>('/api/admin/admin/password', { method: 'PATCH', body: JSON.stringify(payload) });
  },
  orders(params: Record<string, unknown> = {}) {
    return apiFetch<{ orders: Order[] }>(`/api/admin/orders${query(params)}`);
  },
  order(id: string) {
    return apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(id)}`);
  },
  updateOrderStatus(id: string, status: string) {
    return apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },
  updatePayment(id: string, status: string) {
    return apiFetch<{ order: Order }>(`/api/admin/orders/${encodeURIComponent(id)}/payment`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },
  customers(params: Record<string, unknown> = {}) {
    return apiFetch<{ customers: ApiRow[] }>(`/api/admin/customers${query(params)}`);
  },
  customer(id: string) {
    return apiFetch<ApiRow>(`/api/admin/customers/${encodeURIComponent(id)}`);
  },
  notifications() {
    return apiFetch<ApiRow>('/api/admin/notifications');
  },
  readNotification(id: string) {
    return apiFetch<{ ok: true }>(`/api/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
  },
  readAllNotifications() {
    return apiFetch<{ ok: true }>('/api/admin/notifications/read-all', { method: 'PATCH' });
  },
  activity(params: Record<string, unknown> = {}) {
    return apiFetch<ApiRow>(`/api/admin/activity${query(params)}`);
  },
};

export function cartItemToOrderInput(cart: CartItem[]): CreateOrderInput['items'] {
  return cart.map((line) => ({
    productId: line.itemId,
    variantName: line.options.size,
    quantity: line.quantity,
    options: line.options,
  }));
}
