import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { openDatabase } from '../server/db';
import { hashPassword, verifyPassword } from '../server/security';

test('configured admin credentials synchronize on database startup', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'shop-admin-seed-'));
  const databasePath = path.join(directory, 'cafe.sqlite');
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousPassword = process.env.ADMIN_PASSWORD;
  let db: ReturnType<typeof openDatabase> | undefined;

  try {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.ADMIN_PASSWORD = 'first-password';
    db = openDatabase(databasePath);
    const firstHash = (db.prepare('SELECT password_hash FROM users WHERE email = ?')
      .get('admin@example.com') as { password_hash: string }).password_hash;
    assert.equal(verifyPassword('first-password', firstHash), true);
    db.close();
    db = undefined;

    process.env.ADMIN_PASSWORD = 'replacement-password';
    db = openDatabase(databasePath);
    const updatedHash = (db.prepare('SELECT password_hash FROM users WHERE email = ?')
      .get('admin@example.com') as { password_hash: string }).password_hash;
    assert.equal(verifyPassword('first-password', updatedHash), false);
    assert.equal(verifyPassword('replacement-password', updatedHash), true);
  } finally {
    db?.close();
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousPassword;
    rmSync(directory, { recursive: true, force: true });
  }
});

test('configured admin email cannot take over an existing customer account', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'shop-admin-seed-'));
  const databasePath = path.join(directory, 'cafe.sqlite');
  const previousEmail = process.env.ADMIN_EMAIL;
  const previousPassword = process.env.ADMIN_PASSWORD;
  let db: ReturnType<typeof openDatabase> | undefined;

  try {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
    db = openDatabase(databasePath);
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'customer', ?, ?)
    `).run('customer_1', 'Customer', 'admin@example.com', hashPassword('customer-password'), 'now', 'now');
    db.close();
    db = undefined;

    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.ADMIN_PASSWORD = 'replacement-password';
    assert.throws(() => openDatabase(databasePath), /already assigned to a non-admin account/);
  } finally {
    db?.close();
    if (previousEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previousEmail;
    if (previousPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previousPassword;
    rmSync(directory, { recursive: true, force: true });
  }
});
