import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { DbExecutor, ExecuteResult } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "opal.db");

function bindPositionalParams(
  sql: string,
  params: unknown[]
): { sql: string; args: SQLInputValue[] } {
  const args: SQLInputValue[] = [];
  const converted = sql.replace(/\$(\d+)/g, (_match, idxStr) => {
    const idx = Number(idxStr) - 1;
    const val = params[idx];
    if (val === undefined || val === null) {
      args.push(null);
    } else if (typeof val === "boolean") {
      args.push(val ? 1 : 0);
    } else {
      args.push(val as SQLInputValue);
    }
    return "?";
  });
  return { sql: converted, args };
}

export function initSqliteSchema(db: DatabaseSync): {
  addedIsFeaturedColumn: boolean;
} {
  const hadProductsTable = Boolean(
    db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'products'"
      )
      .get()
  );

  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
      loyalty_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      sku TEXT,
      brand TEXT NOT NULL,
      name_en TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('watches', 'perfumes', 'wallets', 'gifts')),
      price REAL NOT NULL CHECK (price >= 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_url TEXT NOT NULL,
      gallery_images TEXT NOT NULL DEFAULT '[]',
      details_json TEXT NOT NULL DEFAULT '{}',
      variations_json TEXT NOT NULL DEFAULT '[]',
      badge TEXT,
      featured INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      is_guest INTEGER NOT NULL DEFAULT 1,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      shipping_city TEXT NOT NULL,
      shipping_country TEXT NOT NULL,
      is_gift INTEGER NOT NULL DEFAULT 0,
      recipient_name TEXT,
      recipient_phone TEXT,
      recipient_address TEXT,
      recipient_city TEXT,
      recipient_country TEXT,
      gift_message TEXT,
      gift_wrap INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cliq', 'visa', 'cod')),
      payment_provider TEXT NOT NULL DEFAULT 'cod',
      payment_status TEXT NOT NULL DEFAULT 'cod_pending' CHECK (payment_status IN ('awaiting_payment', 'paid', 'failed', 'cancelled', 'cod_pending', 'refunded')),
      payment_reference TEXT,
      paid_at TEXT,
      card_last4 TEXT,
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      shipping_fee REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL,
      points_redeemed INTEGER NOT NULL DEFAULT 0,
      points_earned INTEGER NOT NULL DEFAULT 0,
      points_claimed INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL,
      product_name_en TEXT NOT NULL,
      product_name_ar TEXT NOT NULL,
      brand TEXT NOT NULL,
      image_url TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      selected_options_json TEXT NOT NULL DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      points_delta INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      event_type TEXT NOT NULL,
      reference TEXT,
      status TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      locale TEXT NOT NULL DEFAULT 'en',
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const productCols = db.prepare("PRAGMA table_info(products)").all() as {
    name: string;
  }[];
  const colNames = new Set(productCols.map((c) => c.name));
  if (!colNames.has("sku")) db.exec("ALTER TABLE products ADD COLUMN sku TEXT");
  if (!colNames.has("gallery_images"))
    db.exec("ALTER TABLE products ADD COLUMN gallery_images TEXT NOT NULL DEFAULT '[]'");
  if (!colNames.has("details_json"))
    db.exec("ALTER TABLE products ADD COLUMN details_json TEXT NOT NULL DEFAULT '{}'");
  if (!colNames.has("variations_json"))
    db.exec("ALTER TABLE products ADD COLUMN variations_json TEXT NOT NULL DEFAULT '[]'");
  let addedIsFeaturedColumn = false;
  if (!colNames.has("is_featured")) {
    db.exec("ALTER TABLE products ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0");
    addedIsFeaturedColumn = hadProductsTable;
  }

  const orderCols = db.prepare("PRAGMA table_info(orders)").all() as {
    name: string;
  }[];
  const orderColNames = new Set(orderCols.map((c) => c.name));
  if (!orderColNames.has("payment_provider")) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_provider TEXT NOT NULL DEFAULT 'cod'");
  }
  if (!orderColNames.has("payment_status")) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'cod_pending'");
  }
  if (!orderColNames.has("payment_reference")) {
    db.exec("ALTER TABLE orders ADD COLUMN payment_reference TEXT");
  }
  if (!orderColNames.has("paid_at")) {
    db.exec("ALTER TABLE orders ADD COLUMN paid_at TEXT");
  }

  const orderItemCols = db.prepare("PRAGMA table_info(order_items)").all() as {
    name: string;
  }[];
  const orderItemColNames = new Set(orderItemCols.map((c) => c.name));
  if (!orderItemColNames.has("selected_options_json")) {
    db.exec(
      "ALTER TABLE order_items ADD COLUMN selected_options_json TEXT NOT NULL DEFAULT '{}'"
    );
  }

  // Idempotent migration: rebuild SQLite orders table if legacy CHECK constraint blocks 'cliq'
  const ordersTableMeta = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'"
    )
    .get() as { sql?: string } | undefined;

  if (ordersTableMeta?.sql && !ordersTableMeta.sql.includes("'cliq'")) {
    const existingCols = (
      db.prepare("PRAGMA table_info(orders)").all() as { name: string }[]
    ).map((c) => c.name);
    const colList = existingCols.join(", ");

    db.exec("PRAGMA foreign_keys = OFF;");
    db.exec("BEGIN;");
    try {
      db.exec(`
        CREATE TABLE orders_migrated (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          order_number TEXT NOT NULL UNIQUE,
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          is_guest INTEGER NOT NULL DEFAULT 1,
          customer_name TEXT NOT NULL,
          customer_email TEXT NOT NULL,
          customer_phone TEXT NOT NULL,
          shipping_address TEXT NOT NULL,
          shipping_city TEXT NOT NULL,
          shipping_country TEXT NOT NULL,
          is_gift INTEGER NOT NULL DEFAULT 0,
          recipient_name TEXT,
          recipient_phone TEXT,
          recipient_address TEXT,
          recipient_city TEXT,
          recipient_country TEXT,
          gift_message TEXT,
          gift_wrap INTEGER NOT NULL DEFAULT 0,
          payment_method TEXT NOT NULL CHECK (payment_method IN ('cliq', 'visa', 'cod')),
          payment_provider TEXT NOT NULL DEFAULT 'cod',
          payment_status TEXT NOT NULL DEFAULT 'cod_pending' CHECK (payment_status IN ('awaiting_payment', 'paid', 'failed', 'cancelled', 'cod_pending', 'refunded')),
          payment_reference TEXT,
          paid_at TEXT,
          card_last4 TEXT,
          subtotal REAL NOT NULL,
          discount_amount REAL NOT NULL DEFAULT 0,
          shipping_fee REAL NOT NULL DEFAULT 0,
          total REAL NOT NULL,
          points_redeemed INTEGER NOT NULL DEFAULT 0,
          points_earned INTEGER NOT NULL DEFAULT 0,
          points_claimed INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO orders_migrated (${colList}) SELECT ${colList} FROM orders;
        DROP TABLE orders;
        ALTER TABLE orders_migrated RENAME TO orders;
      `);
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      throw err;
    } finally {
      db.exec("PRAGMA foreign_keys = ON;");
    }
  }

  return { addedIsFeaturedColumn };
}

export function createSqliteExecutor(dbPath = DB_PATH): {
  sqlite: DatabaseSync;
  executor: DbExecutor;
  addedIsFeaturedColumn: boolean;
} {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new DatabaseSync(dbPath);
  const { addedIsFeaturedColumn } = initSqliteSchema(sqlite);

  const makeExecutor = (inTx: boolean): DbExecutor => ({
    driver: "sqlite",
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
      const bound = bindPositionalParams(sql, params);
      return sqlite.prepare(bound.sql).all(...bound.args) as T[];
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
      const bound = bindPositionalParams(sql, params);
      return (sqlite.prepare(bound.sql).get(...bound.args) as T | undefined) ?? null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<ExecuteResult> {
      const cleanedSql = sql.replace(/\s+RETURNING\s+id\s*;?\s*$/i, "");
      const bound = bindPositionalParams(cleanedSql, params);
      const res = sqlite.prepare(bound.sql).run(...bound.args);
      return {
        rowCount: Number(res.changes ?? 0),
        insertId:
          res.lastInsertRowid !== undefined
            ? Number(res.lastInsertRowid)
            : undefined,
      };
    },
    async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
      if (inTx) {
        return fn(makeExecutor(true));
      }
      sqlite.exec("BEGIN");
      try {
        const result = await fn(makeExecutor(true));
        sqlite.exec("COMMIT");
        return result;
      } catch (err) {
        sqlite.exec("ROLLBACK");
        throw err;
      }
    },
  });

  return { sqlite, executor: makeExecutor(false), addedIsFeaturedColumn };
}
