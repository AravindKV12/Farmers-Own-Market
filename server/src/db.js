import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.resolve(__dirname, '../database.db');
const db = new Database(dbPath);

// Enable WAL mode and foreign key constraints for reliability
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function migrateOrdersTableIfNeeded() {
  const tableRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'")
    .get();

  if (!tableRow) return;

  const needsMigration =
    !tableRow.sql.includes('DEBIT_CARD') || !tableRow.sql.includes('transaction_id');

  if (!needsMigration) return;

  db.pragma('foreign_keys = OFF');
  db.transaction(() => {
    db.exec(`
      CREATE TABLE orders_migrated (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL,
        total_amount REAL NOT NULL CHECK(total_amount >= 0),
        payment_method TEXT NOT NULL CHECK(payment_method IN ('UPI', 'DEBIT_CARD', 'CREDIT_CARD', 'COD')),
        upi_id TEXT DEFAULT '',
        payment_label TEXT DEFAULT '',
        payment_status TEXT NOT NULL DEFAULT 'paid' CHECK(payment_status IN ('pending', 'paid', 'failed')),
        transaction_id TEXT DEFAULT '',
        delivery_address TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Order Placed'
          CHECK(status IN ('Order Placed', 'Packed', 'Out for Delivery', 'Delivered')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
      );

      INSERT INTO orders_migrated (
        id, customer_id, total_amount, payment_method, upi_id, payment_label,
        payment_status, transaction_id, delivery_address, status, created_at, updated_at
      )
      SELECT
        id,
        customer_id,
        total_amount,
        payment_method,
        upi_id,
        CASE
          WHEN payment_method = 'UPI' AND upi_id != '' THEN 'UPI · ' || upi_id
          WHEN payment_method = 'COD' THEN 'Cash on Delivery'
          ELSE payment_method
        END,
        CASE WHEN payment_method = 'COD' THEN 'pending' ELSE 'paid' END,
        '',
        delivery_address,
        status,
        created_at,
        updated_at
      FROM orders;

      DROP TABLE orders;
      ALTER TABLE orders_migrated RENAME TO orders;
    `);
  })();
  db.pragma('foreign_keys = ON');
}

function migrateUsersTableIfNeeded() {
  const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!columns.includes('username')) {
    db.exec("ALTER TABLE users ADD COLUMN username TEXT DEFAULT ''");
  }

  // Backfill unique usernames for any existing accounts missing one
  const missingUsers = db
    .prepare("SELECT id, email, name FROM users WHERE username IS NULL OR TRIM(username) = ''")
    .all();

  if (missingUsers.length > 0) {
    const checkExists = db.prepare(
      'SELECT id FROM users WHERE LOWER(TRIM(username)) = ? AND id != ?'
    );
    const updateStmt = db.prepare('UPDATE users SET username = ? WHERE id = ?');

    for (const u of missingUsers) {
      const emailPrefix = String(u.email || u.name || `user${u.id}`)
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
      let candidate = emailPrefix || `user${u.id}`;
      let suffix = 1;
      while (checkExists.get(candidate, u.id)) {
        candidate = `${emailPrefix || 'user'}${u.id}_${suffix}`;
        suffix += 1;
      }
      updateStmt.run(candidate, u.id);
    }
  }

  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
    ON users(LOWER(TRIM(username)))
    WHERE TRIM(username) != ''
  `);
}

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      username TEXT DEFAULT '',
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('customer', 'farmer', 'admin')),
      phone TEXT DEFAULT '',
      location TEXT DEFAULT '',
      farm_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL CHECK(category IN ('Vegetables', 'Fruits', 'Grains', 'Dairy')),
      price_per_kg REAL NOT NULL CHECK(price_per_kg > 0),
      stock_kg REAL NOT NULL DEFAULT 0 CHECK(stock_kg >= 0),
      harvest_date TEXT NOT NULL,
      is_organic INTEGER NOT NULL DEFAULT 0,
      image_url TEXT DEFAULT '',
      description TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      total_amount REAL NOT NULL CHECK(total_amount >= 0),
      payment_method TEXT NOT NULL CHECK(payment_method IN ('UPI', 'DEBIT_CARD', 'CREDIT_CARD', 'COD')),
      upi_id TEXT DEFAULT '',
      payment_label TEXT DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'paid' CHECK(payment_status IN ('pending', 'paid', 'failed')),
      transaction_id TEXT DEFAULT '',
      delivery_address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Order Placed'
        CHECK(status IN ('Order Placed', 'Packed', 'Out for Delivery', 'Delivered')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      farmer_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity_kg REAL NOT NULL CHECK(quantity_kg > 0),
      price_per_kg REAL NOT NULL CHECK(price_per_kg > 0),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
      FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Stores ONLY tokenized & masked payment references (never raw card numbers, CVV, or UPI PIN)
    CREATE TABLE IF NOT EXISTS payment_methods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      method_type TEXT NOT NULL CHECK(method_type IN ('UPI', 'DEBIT_CARD', 'CREDIT_CARD')),
      gateway_token TEXT NOT NULL UNIQUE,
      holder_name TEXT NOT NULL DEFAULT '',
      brand TEXT NOT NULL DEFAULT '',
      masked_identifier TEXT NOT NULL,
      last4 TEXT DEFAULT '',
      expiry_month INTEGER,
      expiry_year INTEGER,
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT NOT NULL UNIQUE,
      gateway_reference TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      order_ids_json TEXT NOT NULL DEFAULT '[]',
      payment_method_id INTEGER,
      method_type TEXT NOT NULL CHECK(method_type IN ('UPI', 'DEBIT_CARD', 'CREDIT_CARD', 'COD')),
      masked_identifier TEXT NOT NULL,
      amount REAL NOT NULL CHECK(amount >= 0),
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL CHECK(status IN ('pending', 'success', 'failed')),
      failure_reason TEXT DEFAULT '',
      utr_number TEXT DEFAULT '',
      receipt_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (payment_method_id) REFERENCES payment_methods(id) ON DELETE SET NULL
    );
  `);

  migrateUsersTableIfNeeded();
  migrateOrdersTableIfNeeded();
  migratePaymentsTableIfNeeded();
}

function migratePaymentsTableIfNeeded() {
  const columns = db.prepare('PRAGMA table_info(payments)').all().map((c) => c.name);
  if (!columns.includes('utr_number')) {
    db.exec("ALTER TABLE payments ADD COLUMN utr_number TEXT DEFAULT ''");
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_utr_unique
    ON payments(TRIM(utr_number))
    WHERE TRIM(utr_number) != ''
  `);
}

export default db;
