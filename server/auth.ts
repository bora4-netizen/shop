import type { RequestHandler, Response } from 'express';
import { now } from './db';
import { hashToken, newToken } from './security';
import { HttpError, type AppRequest, type PublicUser } from './http';

const SESSION_COOKIE = 'rr_session';
const SESSION_DAYS = 7;

export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      try { return decodeURIComponent(rest.join('=')); } catch { return rest.join('='); }
    }
  }
  return null;
}

export const loadSession: RequestHandler = (req, _res, next) => {
  const request = req as AppRequest;
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  if (!token) { next(); return; }
  const user = request.db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.phone, u.theme
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashToken(token), now()) as PublicUser | undefined;
  if (!user) {
    request.db.prepare('DELETE FROM sessions WHERE token_hash = ? AND expires_at <= ?').run(hashToken(token), now());
    next();
    return;
  }
  request.user = user;
  request.sessionToken = token;
  next();
};

export function createSession(db: AppRequest['db'], res: Response, user: PublicUser): string {
  const token = newToken();
  const createdAt = now();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(hashToken(token), user.id, createdAt, expiresAt);
  const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.append('Set-Cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${secure}`);
  return token;
}

export function destroySession(db: AppRequest['db'], res: Response, token?: string): void {
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  res.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!(req as AppRequest).user) {
    next(new HttpError(401, 'Please sign in to continue.'));
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  const user = (req as AppRequest).user;
  if (!user || user.role !== 'admin') {
    next(new HttpError(403, 'Admin access is required.'));
    return;
  }
  next();
};
