const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// In Electron, store DB in user data folder so it persists across updates
// In dev, store next to the backend code
let dbDir;
if (process.env.STOCKOS_DB_DIR) {
  dbDir = process.env.STOCKOS_DB_DIR;
} else {
  dbDir = __dirname;
}

if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.join(dbDir, 'stockos.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode TEXT UNIQUE NOT NULL,
    model TEXT,
    tipi TEXT,
    cinsi TEXT,
    uretici TEXT,
    satis_fiyati REAL,
    sa_fiyati REAL,
    satin_alma_tipi TEXT,
    tarih TEXT,
    status TEXT DEFAULT 'available',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER REFERENCES products(id),
    barcode TEXT,
    shop_id INTEGER REFERENCES shops(id),
    sold_by TEXT,
    sale_price REAL,
    sale_currency TEXT,
    sale_price_usd REAL,
    exchange_rate REAL,
    sold_at TEXT DEFAULT (datetime('now')),
    cancelled INTEGER DEFAULT 0,
    cancelled_at TEXT,
    notes TEXT
  );
`);

// Seed default shops
const insertShop = db.prepare('INSERT OR IGNORE INTO shops (id, name) VALUES (?, ?)');
insertShop.run(1, 'Shop 1');
insertShop.run(2, 'Shop 2');
insertShop.run(3, 'Shop 3');

module.exports = db;
