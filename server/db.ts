import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { SEED_PRODUCTS } from '../src/data/menu';
import { hashPassword } from './security';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

export type Db = Database.Database;

export function now(): string {
  return new Date().toISOString();
}

export function openDatabase(filename = process.env.DB_PATH ?? path.join(process.cwd(), 'data', 'cafe.sqlite')): Db {
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  migrate(db);
  seed(db);
  return db;
}

function migrate(db: Db): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  const current = (db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations').get() as { version: number }).version;
  const files = fs.readdirSync(MIGRATIONS_DIR)
    .filter((name) => /^\d+_.*\.sql$/.test(name))
    .sort();

  for (const file of files) {
    const version = Number(file.split('_')[0]);
    if (version <= current) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT OR IGNORE INTO schema_migrations (version) VALUES (?)').run(version);
    })();
  }
}

function seedAdmin(db: Db, timestamp: string): void {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return;

  db.prepare(`
    INSERT OR IGNORE INTO users (id, name, email, phone, password_hash, role, theme, created_at, updated_at)
    VALUES (?, ?, ?, NULL, ?, 'admin', 'light', ?, ?)
  `).run('usr_admin_1', 'Roast & Ritual Admin', adminEmail, hashPassword(adminPassword), timestamp, timestamp);
}

function seed(db: Db): void {
  const timestamp = now();
  seedAdmin(db, timestamp);

  const alreadySeeded = db.prepare("SELECT value FROM app_meta WHERE key = 'catalog_seed_v1'").get();
  if (alreadySeeded) return;

  db.transaction(() => {
    const categoryIds = new Map<string, string>();
    const categories = [...new Set(SEED_PRODUCTS.map((product) => product.category))];
    const insertCategory = db.prepare(`
      INSERT OR IGNORE INTO categories (id, name, description, image, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    categories.forEach((name, index) => {
      const id = `cat_${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
      categoryIds.set(name, id);
      const firstImage = SEED_PRODUCTS.find((product) => product.category === name)?.image ?? '';
      insertCategory.run(id, name, `${name} selection, prepared with intention.`, firstImage, index, timestamp, timestamp);
    });

    const insertProduct = db.prepare(`
      INSERT OR IGNORE INTO products (
        id, category_id, name, description, tasting_notes, image, is_drink, customizable,
        temperatures, default_temp, caffeine_level, caffeine_mg, allergens, tags, popularity,
        is_available, regular_price, sale_price, stock_qty, low_stock_threshold, created_at, updated_at
      ) VALUES (
        @id, @categoryId, @name, @description, @tastingNotes, @image, @isDrink, @customizable,
        @temperatures, @defaultTemp, @caffeineLevel, @caffeineMg, @allergens, @tags, @popularity,
        @isAvailable, @regularPrice, NULL, @stockQty, 5, @createdAt, @updatedAt
      )
    `);
    const insertVariant = db.prepare(`
      INSERT OR IGNORE INTO product_variants (id, product_id, name, price_delta, stock_qty)
      VALUES (?, ?, ?, ?, ?)
    `);

    for (const product of SEED_PRODUCTS) {
      const categoryId = categoryIds.get(product.category);
      if (!categoryId) continue;
      insertProduct.run({
        id: product.id,
        categoryId,
        name: product.name,
        description: product.description,
        tastingNotes: product.tastingNotes,
        image: product.image,
        isDrink: product.isDrink ? 1 : 0,
        customizable: product.customizable ? 1 : 0,
        temperatures: JSON.stringify(product.temperatures ?? []),
        defaultTemp: product.defaultTemp ?? 'Hot',
        caffeineLevel: product.caffeineLevel,
        caffeineMg: product.caffeineMg ?? 0,
        allergens: JSON.stringify(product.allergens),
        tags: JSON.stringify(product.tags),
        popularity: product.popularity,
        isAvailable: product.inStock ? 1 : 0,
        regularPrice: product.price,
        stockQty: product.inStock ? 50 : 0,
        createdAt: timestamp,
        updatedAt: timestamp,
      });
      for (const [name, delta] of [['Small', 0], ['Medium', product.isDrink ? 0.75 : 0], ['Large', product.isDrink ? 1.25 : 0]] as const) {
        insertVariant.run(`${product.id}_${name.toLowerCase()}`, product.id, name, delta, product.inStock ? 50 : 0);
      }
    }
    db.prepare('INSERT INTO app_meta (key, value) VALUES (?, ?)').run('catalog_seed_v1', timestamp);
  })();
}
