import type { AuthResult, AuthService, AuthSession, AuthUser, LoginInput, RegisterInput, UserRole } from './types';

type SessionResponse = { user: AuthUser | null };

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/auth${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    const body = await response.json().catch(() => null) as { error?: unknown } | null;
    if (typeof body?.error === 'string') message = body.error;
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

function toSession(user: AuthUser): AuthSession {
  return { user };
}

export const authService: AuthService = {
  async getSession() {
    const { user } = await apiRequest<SessionResponse>('/me');
    return user ? toSession(user) : null;
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const { user } = await apiRequest<SessionResponse>('/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!user) throw new Error('Unable to sign in.');
    return { session: toSession(user) };
  },

  async register(input: RegisterInput): Promise<AuthResult> {
    const { user } = await apiRequest<SessionResponse>('/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    if (!user) throw new Error('Unable to create account.');
    return { session: toSession(user) };
  },

  async logout() {
    await apiRequest<{ ok: boolean }>('/logout', { method: 'POST' });
  },

  async getVerifiedRole(): Promise<UserRole | null> {
    const session = await this.getSession();
    return session?.user.role ?? null;
  },
};
