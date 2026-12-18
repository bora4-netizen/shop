import type { UserRole } from './types';
import { authService } from './authService';

/**
 * Centralized role/route guard helpers.
 * Swap the underlying checks by changing authService (or these helpers) only.
 */
export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === 'admin';
}

export async function verifyAdminAccess(): Promise<boolean> {
  const role = await authService.getVerifiedRole();
  return isAdminRole(role);
}

export function getPostAuthRedirect(role: UserRole | null | undefined): string {
  return isAdminRole(role) ? '#/admin' : '#/';
}
