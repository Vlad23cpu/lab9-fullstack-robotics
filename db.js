import Database from 'better-sqlite3';

export function openDb(path = 'robotics-lab.db') {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS kits (
      id INTEGER PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 3 AND 120),
      platform TEXT NOT NULL CHECK(length(trim(platform)) BETWEEN 2 AND 60),
      quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0 AND quantity <= 500),
      availability TEXT NOT NULL DEFAULT 'in_stock'
        CHECK(availability IN ('in_stock', 'reserved', 'out_of_stock')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_kits_owner ON kits(owner_id);
  `);

  return db;
}
