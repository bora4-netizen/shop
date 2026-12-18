import { create } from 'zustand';
import { authService } from './authService';
import type { AuthSession, AuthUser, LoginInput, RegisterInput, UserRole } from './types';

interface AuthState {
  session: AuthSession | null;
  user: AuthUser | null;
  role: UserRole | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  login: (input: LoginInput) => Promise<AuthSession>;
  register: (input: RegisterInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  role: null,
  initialized: false,
  loading: false,
  error: null,

  initialize: async () => {
    set({ loading: true, error: null });
    try {
      const session = await authService.getSession();
      const role = session ? await authService.getVerifiedRole() : null;
      set({ session, user: session?.user ?? null, role, initialized: true, loading: false });
    } catch {
      set({ session: null, user: null, role: null, initialized: true, loading: false });
    }
  },

  login: async (input) => {
    set({ loading: true, error: null });
    try {
      const { session } = await authService.login(input);
      const role = await authService.getVerifiedRole();
      set({ session, user: session.user, role, loading: false });
      return session;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unable to sign in.';
      set({ loading: false, error: msg });
      throw e;
    }
  },

  register: async (input) => {
    set({ loading: true, error: null });
    try {
      const { session } = await authService.register(input);
      const role = await authService.getVerifiedRole();
      set({ session, user: session.user, role, loading: false });
      return session;
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Unable to create account.';
      set({ loading: false, error: msg });
      throw e;
    }
  },

  logout: async () => {
    set({ loading: true, error: null });
    try {
      await authService.logout();
    } finally {
      set({ session: null, user: null, role: null, loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));

export function useIsAdmin() {
  return useAuthStore((s) => s.role === 'admin' && !!s.session);
}
