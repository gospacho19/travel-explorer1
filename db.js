const path = require('node:path');
const fs = require('node:fs');
const { Database } = require('node-sqlite3-wasm');

const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'app.db');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_name  TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS favorites (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    country_code TEXT NOT NULL,
    country_name TEXT NOT NULL,
    flag_emoji   TEXT,
    region       TEXT,
    capital      TEXT,
    note         TEXT DEFAULT '',
    created_at   TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, country_code)
  );

  CREATE TABLE IF NOT EXISTS search_history (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
    query      TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
  CREATE INDEX IF NOT EXISTS idx_search_user    ON search_history(user_id);
`);

function run(sql, params = []) {
  const stmt = db.prepare(sql);
  try { return stmt.run(params); } finally { stmt.finalize(); }
}

function get(sql, params = []) {
  const stmt = db.prepare(sql);
  try { return stmt.get(params); } finally { stmt.finalize(); }
}

function all(sql, params = []) {
  const stmt = db.prepare(sql);
  try { return stmt.all(params); } finally { stmt.finalize(); }
}

const users = {
  create({ email, passwordHash, displayName }) {
    return run(
      'INSERT INTO users (email, password_hash, display_name) VALUES (?, ?, ?)',
      [email.toLowerCase().trim(), passwordHash, displayName.trim()]
    );
  },

  findByEmail(email) {
    return get('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
  },

  findById(id) {
    return get(
      'SELECT id, email, display_name, created_at FROM users WHERE id = ?',
      [id]
    );
  },
};

const favorites = {
  list(userId) {
    return all(
      'SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );
  },

  add({ userId, countryCode, countryName, flagEmoji, region, capital, note = '' }) {
    return run(
      `INSERT INTO favorites
         (user_id, country_code, country_name, flag_emoji, region, capital, note)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, country_code) DO UPDATE SET note = excluded.note`,
      [userId, countryCode, countryName, flagEmoji || '', region || '', capital || '', note]
    );
  },

  remove({ userId, countryCode }) {
    return run(
      'DELETE FROM favorites WHERE user_id = ? AND country_code = ?',
      [userId, countryCode]
    );
  },

  has({ userId, countryCode }) {
    return Boolean(
      get('SELECT 1 FROM favorites WHERE user_id = ? AND country_code = ?', [
        userId, countryCode,
      ])
    );
  },

  updateNote({ userId, countryCode, note }) {
    return run(
      'UPDATE favorites SET note = ? WHERE user_id = ? AND country_code = ?',
      [note, userId, countryCode]
    );
  },
};

const searches = {
  log({ userId, query }) {
    return run(
      'INSERT INTO search_history (user_id, query) VALUES (?, ?)',
      [userId || null, query]
    );
  },

  recentForUser(userId, limit = 8) {
    return all(
      `SELECT query, MAX(created_at) AS created_at
       FROM search_history
       WHERE user_id = ?
       GROUP BY query
       ORDER BY created_at DESC
       LIMIT ?`,
      [userId, limit]
    );
  },
};

module.exports = { db, users, favorites, searches };
