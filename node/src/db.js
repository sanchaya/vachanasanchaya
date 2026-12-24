import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { firstLetter, now } from './text.js';

const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean);
/** Columns that a database copied from an older version may lack. */
const ADDED = [
  ['users', 'status', "VARCHAR(20) NOT NULL DEFAULT 'active'"], ['users', 'about', 'TEXT'],
  ['vachanas', 'book_id', 'INTEGER'], ['vachanas', 'section', 'VARCHAR(255)'], ['vachanas', 'position', 'INTEGER'], ['dictionary', 'page', 'INTEGER'],
  ['vachanas', 'source_book_id', 'INTEGER'], ['vachanas', 'source_page', 'VARCHAR(20)'], ['vachanas', 'source_url', 'TEXT'],
  ['books', 'category', 'VARCHAR(40)'], ['books', 'hidden', 'INTEGER'], ['books', 'list_key', 'TEXT'], ['books', 'kept', 'TEXT'],
];

/**
 * Opens a SQLite file, or a MySQL or MariaDB server when given a mysql:// address.
 * Everything above this file is written once, in SQL that both understand.
 */
export async function openDb(address, { readOnly = false } = {}) {
  const driver = /^(mysql|mariadb):/.test(address) ? await openMysql(address) : openSqlite(address, readOnly);
  const { query, run } = driver;

  const db = {
    ...driver, address,
    all: (sql, ...args) => query(sql, args),
    get: async (sql, ...args) => (await query(sql, args))[0],
    value: async (sql, ...args) => Object.values((await query(sql, args))[0] ?? {})[0],
    run: (sql, ...args) => run(sql, args),
    /** Rows for a list of ids, in the order of the list. */
    async byIds(sql, ids) {
      if (!ids.length) return [];
      const map = new Map((await driver.whereIn(sql, ids)).map((r) => [r.id, r]));
      return ids.map((id) => map.get(id)).filter(Boolean);
    },
    async insert(table, row) {
      const r = { created_at: now(), updated_at: now(), ...row };
      const cols = Object.keys(r);
      return (await run(`INSERT INTO ${table} (${cols.map(quote)}) VALUES (${cols.map(() => '?')})`, Object.values(r))).id;
    },
    /** The statement for an update. With `old`, it only applies while the row still holds those values. */
    updating(table, id, row, old) {
      const r = { ...row, updated_at: now() };
      const guard = old ? Object.keys(row) : [];
      return [`UPDATE ${table} SET ${Object.keys(r).map((c) => `${quote(c)} = ?`)} WHERE id = ?${guard.map((c) => ` AND ${quote(c)} ${driver.same} ?`).join('')}`,
        ...Object.values(r), id, ...guard.map((c) => old[c])];
    },
    /** Returns false when someone else changed the row first. */
    update: async (table, id, row, old) => (await db.run(...db.updating(table, id, row, old))).changes > 0,
    /** Insert or update a text together with its first letter, keeping the old text as history. */
    async saveVachana(id, row, { userId = null, reviewerId = null, old: seen, also = [] } = {}) {
      const r = 'vachana' in row ? { ...row, vachana_first_letter: firstLetter(row.vachana) } : row;
      if (!id) return db.insert('vachanas', r);
      const old = seen ?? await db.get('SELECT * FROM vachanas WHERE id = ?', id);
      const list = [db.updating('vachanas', id, r, old)];
      if ('vachana' in row && old.vachana !== row.vachana) {
        list.push(['INSERT INTO old_vachanas (vachana_id, old_vachana, old_vachanaid, old_name, publisher_id, reviewer_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          id, old.vachana, old.vachanaid, old.name, userId, reviewerId, now(), now()]);
      }
      return (await db.batch([...list, ...also])) && id;
    },
  };
  if (!readOnly) {
    const isTable = (x) => x.startsWith('CREATE TABLE');
    await driver.create(SCHEMA.filter(isTable));
    for (const [table, column, type] of ADDED) {
      if (!(await driver.columns(table)).includes(column)) await run(`ALTER TABLE ${table} ADD COLUMN ${quote(column)} ${type}`, []);
    }
    await driver.create(SCHEMA.filter((x) => !isTable(x)));
  }
  return db;
}
const quote = (c) => `\`${c}\``;

function openSqlite(path, readOnly) {
  if (path !== ':memory:' && !readOnly) mkdirSync(dirname(path), { recursive: true });
  const raw = new DatabaseSync(path, { readOnly });
  raw.exec(`PRAGMA busy_timeout = 5000; PRAGMA cache_size = -65536; PRAGMA mmap_size = 1073741824;${readOnly ? '' : 'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;'}`);
  const statements = new Map();
  const prepare = (sql) => {
    let s = statements.get(sql);
    if (!s) statements.set(sql, (s = raw.prepare(sql)));
    return s;
  };
  const runNow = (sql, args) => {
    const r = prepare(sql).run(...args);
    return { id: Number(r.lastInsertRowid), changes: Number(r.changes) };
  };
  return {
    kind: 'sqlite', raw, same: 'IS',
    query: async (sql, args) => prepare(sql).all(...args),
    run: async (sql, args) => runNow(sql, args),
    whereIn: async (sql, ids) => prepare(`${sql} IN (SELECT value FROM json_each(?))`).all(JSON.stringify(ids)),
    /** All or nothing. Stops and returns false when the first statement changes no row. */
    async batch(list) {
      raw.exec('BEGIN IMMEDIATE');
      try {
        for (const [i, [sql, ...args]] of list.entries()) {
          if (!runNow(sql, args).changes && i === 0) { raw.exec('ROLLBACK'); return false; }
        }
        raw.exec('COMMIT');
        return true;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
    columns: async (table) => raw.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name),
    create: async (list) => list.forEach((s) => raw.exec(s)),
    close: async () => raw.close(),
  };
}

async function openMysql(address) {
  const { default: mysql } = await import('mysql2/promise');
  const pool = mysql.createPool({
    uri: address.replace(/^mariadb:/, 'mysql:'), charset: 'utf8mb4_bin', dateStrings: true, decimalNumbers: true, timezone: 'Z',
    connectionLimit: Number(process.env.DATABASE_CONNECTIONS ?? 10),
  });
  const run = async (sql, args, on = pool) => {
    const [r] = await on.query(sql, args);
    return { id: r.insertId, changes: r.affectedRows };
  };
  return {
    kind: 'mysql', raw: pool, same: '<=>',
    query: async (sql, args) => (await pool.query(sql, args))[0],
    run: (sql, args) => run(sql, args),
    whereIn: async (sql, ids) => (await pool.query(`${sql} IN (?)`, [ids]))[0],
    async batch(list) {
      const on = await pool.getConnection();
      try {
        await on.beginTransaction();
        for (const [i, [sql, ...args]] of list.entries()) {
          if (!(await run(sql, args, on)).changes && i === 0) { await on.rollback(); return false; }
        }
        await on.commit();
        return true;
      } catch (e) {
        await on.rollback();
        throw e;
      } finally {
        on.release();
      }
    },
    columns: async (table) => (await pool.query('SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION', [table]))[0].map((r) => r.c),
    async create(list) {
      const [have] = await pool.query('SELECT DISTINCT INDEX_NAME AS i FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE()');
      for (const s of list) {
        const [, index] = s.match(/^CREATE INDEX IF NOT EXISTS (\w+)/) ?? [];
        if (!index) await pool.query(`${s.replace('INTEGER PRIMARY KEY', 'INTEGER PRIMARY KEY AUTO_INCREMENT')} DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_bin`);
        else if (!have.some((h) => h.i === index)) await pool.query(s.replace('IF NOT EXISTS ', '').replace('substr(vachana, 1, 40)', 'vachana(40)'));
      }
    },
    close: () => pool.end(),
  };
}
