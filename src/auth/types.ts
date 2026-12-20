export type UserRole = 'admin' | 'customer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  user: AuthUser;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface AuthResult {
  session: AuthSession;
}

export interface AuthService {
  getSession(): Promise<AuthSession | null>;
  login(input: LoginInput): Promise<AuthResult>;
  register(input: RegisterInput): Promise<AuthResult>;
  logout(): Promise<void>;
  /**
   * Verifies the current session/user role. UI and guards should use this
   * instead of reading role from local UI state directly.
   */
  getVerifiedRole(): Promise<UserRole | null>;
}
