import { Router } from 'express';
import { z } from 'zod';
import { createSession, destroySession, requireAuth } from '../auth';
import { now } from '../db';
import { HttpError, asyncRoute, parseBody, type AppRequest } from '../http';
import { hashPassword, newId, verifyPassword } from '../security';
import type { PublicUser } from '../http';

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function publicUser(row: Record<string, any>): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    phone: row.phone ?? null,
    theme: row.theme ?? 'light',
  };
}

function checkRateLimit(key: string): void {
  const nowMs = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt < nowMs) {
    loginAttempts.set(key, { count: 0, resetAt: nowMs + 15 * 60_000 });
    return;
  }
  if (entry.count >= 10) throw new HttpError(429, 'Too many sign-in attempts. Please try again in a few minutes.');
}

export function authRouter(): Router {
  const router = Router();

  router.post('/register', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(160),
      password: z.string().min(8).max(200),
    }), req.body);
    const request = req as AppRequest;
    const email = input.email.toLowerCase();
    const exists = request.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) throw new HttpError(409, 'An account with this email already exists.');
    const user = {
      id: newId('usr'),
      name: input.name,
      email,
      phone: null,
      password_hash: hashPassword(input.password),
      role: 'customer',
      theme: 'light',
      created_at: now(),
      updated_at: now(),
    };
    request.db.prepare(`
      INSERT INTO users (id, name, email, phone, password_hash, role, theme, created_at, updated_at)
      VALUES (@id, @name, @email, @phone, @password_hash, @role, @theme, @created_at, @updated_at)
    `).run(user);
    request.db.prepare(`
      INSERT INTO customers (id, user_id, name, email, phone, created_at, updated_at)
      VALUES (?, ?, ?, ?, NULL, ?, ?)
    `).run(newId('cus'), user.id, user.name, user.email, user.created_at, user.created_at);
    const result = publicUser(user);
    createSession(request.db, res, result);
    res.status(201).json({ user: result });
  }));

  router.post('/login', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      email: z.string().trim().email().max(160),
      password: z.string().min(1).max(200),
    }), req.body);
    const request = req as AppRequest;
    const email = input.email.toLowerCase();
    const key = `${request.ip ?? 'unknown'}:${email}`;
    checkRateLimit(key);
    const row = request.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, any> | undefined;
    if (!row || !verifyPassword(input.password, row.password_hash)) {
      const entry = loginAttempts.get(key) ?? { count: 0, resetAt: Date.now() + 15 * 60_000 };
      entry.count += 1;
      loginAttempts.set(key, entry);
      throw new HttpError(401, 'Invalid email or password.');
    }
    loginAttempts.delete(key);
    const user = publicUser(row);
    createSession(request.db, res, user);
    res.json({ user });
  }));

  router.post('/logout', asyncRoute((req, res) => {
    const request = req as AppRequest;
    destroySession(request.db, res, request.sessionToken);
    res.json({ ok: true });
  }));

  router.get('/me', asyncRoute((req, res) => {
    res.json({ user: (req as AppRequest).user ?? null });
  }));

  router.post('/migrate-legacy', asyncRoute((req, res) => {
    const input = parseBody(z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().max(160),
      password: z.string().min(8).max(200),
    }), req.body);
    const request = req as AppRequest;
    const email = input.email.toLowerCase();
    const existing = request.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, any> | undefined;
    if (existing) {
      if (!verifyPassword(input.password, existing.password_hash)) {
        throw new HttpError(401, 'Invalid email or password.');
      }
      const user = publicUser(existing);
      createSession(request.db, res, user);
      res.json({ user, migrated: false });
      return;
    }
    const timestamp = now();
    const user = {
      id: newId('usr'),
      name: input.name,
      email,
      phone: null,
      password_hash: hashPassword(input.password),
      role: 'customer',
      theme: 'light',
      created_at: timestamp,
      updated_at: timestamp,
    };
    request.db.transaction(() => {
      request.db.prepare(`
        INSERT INTO users (id, name, email, phone, password_hash, role, theme, created_at, updated_at)
        VALUES (@id, @name, @email, @phone, @password_hash, @role, @theme, @created_at, @updated_at)
      `).run(user);
      request.db.prepare(`
        INSERT INTO customers (id, user_id, name, email, phone, created_at, updated_at)
        VALUES (?, ?, ?, ?, NULL, ?, ?)
      `).run(newId('cus'), user.id, user.name, user.email, timestamp, timestamp);
    })();
    const result = publicUser(user);
    createSession(request.db, res, result);
    res.status(201).json({ user: result, migrated: true });
  }));

  router.patch('/profile', requireAuth, asyncRoute((req, res) => {
    const input = parseBody(z.object({
      name: z.string().trim().min(2).max(80),
      phone: z.string().trim().max(40).nullable().optional(),
    }), req.body);
    const request = req as AppRequest;
    const user = request.user!;
    request.db.prepare('UPDATE users SET name = ?, phone = ?, updated_at = ? WHERE id = ?')
      .run(input.name, input.phone ?? null, now(), user.id);
    request.db.prepare('UPDATE customers SET name = ?, phone = ?, updated_at = ? WHERE user_id = ?')
      .run(input.name, input.phone ?? null, now(), user.id);
    res.json({ user: { ...user, name: input.name, phone: input.phone ?? null } });
  }));

  router.patch('/password', requireAuth, asyncRoute((req, res) => {
    const input = parseBody(z.object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8).max(200),
    }), req.body);
    const request = req as AppRequest;
    const row = request.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(request.user!.id) as { password_hash: string };
    if (!verifyPassword(input.currentPassword, row.password_hash)) throw new HttpError(400, 'Current password is incorrect.');
    request.db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(hashPassword(input.newPassword), now(), request.user!.id);
    res.json({ ok: true });
  }));

  router.patch('/preferences', requireAuth, asyncRoute((req, res) => {
    const input = parseBody(z.object({ theme: z.enum(['light', 'dark']) }), req.body);
    const request = req as AppRequest;
    request.db.prepare('UPDATE users SET theme = ?, updated_at = ? WHERE id = ?')
      .run(input.theme, now(), request.user!.id);
    res.json({ user: { ...request.user!, theme: input.theme } });
  }));

  return router;
}
