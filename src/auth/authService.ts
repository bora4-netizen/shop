import type { AuthResult, AuthService, AuthSession, AuthUser, LoginInput, RegisterInput, UserRole } from './types';

const USERS_KEY = 'rr_auth_users';
const SESSION_KEY = 'rr_auth_session';

type StoredUser = AuthUser & { password: string };

/**
 * Local mock auth service.
 *
 * Swap point for real backend integration:
 * - Replace these localStorage reads/writes with API calls (e.g. POST /auth/login,
 *   POST /auth/register, POST /auth/logout, GET /auth/session).
 * - Have getVerifiedRole() call a backend endpoint that verifies the token/session
 *   and returns the trusted role from the database.
 * - Keep the AuthService interface stable so UI/guards do not need to change.
 */

function loadUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function seedUsers() {
  const existing = loadUsers();
  if (existing.length > 0) return;
  const seeded: StoredUser[] = [
    {
      id: 'usr_admin_1',
      name: 'Roast & Ritual Admin',
      email: 'admin@roastandritual.co',
      role: 'admin',
      password: 'Admin1234!',
    },
  ];
  saveUsers(seeded);
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function toPublicUser(user: StoredUser): AuthUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function makeToken() {
  return `mock_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function loadSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

function saveSession(session: AuthSession | null) {
  if (!session) localStorage.removeItem(SESSION_KEY);
  else localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

async function simulateLatency(ms = 350) {
  await new Promise((r) => setTimeout(r, ms));
}

export const authService: AuthService = {
  async getSession() {
    seedUsers();
    const session = loadSession();
    if (!session) return null;
    // Verify session against stored user record (mock server-side verification).
    const user = loadUsers().find((u) => u.id === session.user.id);
    if (!user) {
      saveSession(null);
      return null;
    }
    const verified: AuthSession = { ...session, user: toPublicUser(user) };
    saveSession(verified);
    return verified;
  },

  async login(input: LoginInput): Promise<AuthResult> {
    seedUsers();
    await simulateLatency();
    const email = normalizeEmail(input.email);
    const password = input.password;
    const user = loadUsers().find((u) => normalizeEmail(u.email) === email);
    if (!user || user.password !== password) {
      throw new Error('Invalid email or password.');
    }
    const session: AuthSession = { user: toPublicUser(user), token: makeToken() };
    saveSession(session);
    return { session };
  },

  async register(input: RegisterInput): Promise<AuthResult> {
    seedUsers();
    await simulateLatency();
    const name = input.name.trim();
    const email = normalizeEmail(input.email);
    const password = input.password;

    if (!name) throw new Error('Full name is required.');
    if (!email) throw new Error('Email is required.');
    if (password.length < 8) throw new Error('Password must be at least 8 characters.');

    const users = loadUsers();
    if (users.some((u) => normalizeEmail(u.email) === email)) {
      throw new Error('An account with this email already exists.');
    }

    const newUser: StoredUser = {
      id: `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      email,
      // Public registration always creates a customer. Admin roles should be
      // assigned by a trusted backend/admin workflow, never by the client.
      role: 'customer',
      password,
    };
    users.push(newUser);
    saveUsers(users);

    const session: AuthSession = { user: toPublicUser(newUser), token: makeToken() };
    saveSession(session);
    return { session };
  },

  async logout() {
    await simulateLatency(150);
    saveSession(null);
  },

  async getVerifiedRole(): Promise<UserRole | null> {
    const session = await this.getSession();
    return session?.user.role ?? null;
  },
};
