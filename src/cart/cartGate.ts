import { useAuthStore } from '../auth/authStore';
import { savePendingCartItem, type PendingCartItem } from './pendingCart';
import { useStore } from '../store';

export function requireCartAuth(pending: PendingCartItem): boolean {
  const { user } = useAuthStore.getState();
  if (user) return true;
  savePendingCartItem(pending);
  useStore.getState().addToast('Please sign in to add items to your bag.', 'info');
  window.location.hash = '#/login?redirect=/&intent=add-to-cart';
  return false;
}
