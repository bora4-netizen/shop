import { create } from 'zustand';
import { authService } from './authService';
import type { AuthSession, LoginInput, RegisterInput } from './types';

interface AuthState {
  session: AuthSession | null;
  user: AuthSession['user'] | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  login: (input: LoginInput) => Promise<AuthSession>;
  register: (input: RegisterInput) => Promise<AuthSession>;
  logout: () => Promise<void>;
  updateUser: (patch: Partial<AuthSession['user']>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  initialized: false,
  loading: false,
  error: null,

  initialize: async () => {
    set({ loading: true, error: null });
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Auth init timeout')), 5000),
    );
    try {
      const session = await Promise.race([authService.getSession(), timeout]);
      set({ session, user: session?.user ?? null, initialized: true, loading: false });
    } catch {
      set({ session: null, user: null, initialized: true, loading: false });
    }
  },

  login: async (input) => {
    set({ loading: true, error: null });
    try {
      const { session } = await authService.login(input);
      set({ session, user: session.user, loading: false });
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
      set({ session, user: session.user, loading: false });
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
      set({ session: null, user: null, loading: false });
    }
  },

  updateUser: (patch) => {
    set((state) => {
      if (!state.user) return {};
      const user = { ...state.user, ...patch };
      return { user, session: state.session ? { ...state.session, user } : state.session };
    });
  },

  clearError: () => set({ error: null }),
}));

export function useIsAdmin() {
  return useAuthStore((s) => s.user?.role === 'admin' && !!s.session);
}
