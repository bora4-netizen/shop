import { authService } from '../auth/authService';
import type { CustomizationOptions } from '../types';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function requireAuth() {
  const session = await authService.getSession();
  if (!session) throw new ApiError(401, 'Unauthorized');
  return session;
}

// Mock protected cart mutation endpoints (swap to real HTTP calls in production).
export async function postCartItem(_payload: { itemId: string; options: CustomizationOptions; quantity: number }) {
  await requireAuth();
  return { ok: true as const };
}

export async function patchCartItem(_lineId: string, _payload: { options?: CustomizationOptions; quantity?: number }) {
  await requireAuth();
  return { ok: true as const };
}

export async function deleteCartItem(_lineId: string) {
  await requireAuth();
  return { ok: true as const };
}
