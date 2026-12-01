import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const root = fileURLToPath(new URL('../', import.meta.url));
export const dataDir = process.env.DATA_DIR || path.join(root, 'data');
fs.mkdirSync(dataDir, {
  recursive: true
});
export const postgres = Boolean(process.env.DATABASE_URL) || process.env.DB_ENGINE === 'postgres';
const pg = postgres ? new (await import('pg')).Pool({
  connectionString: process.env.DATABASE_URL
}) : null;
const sqlite = postgres ? null : new DatabaseSync(path.join(dataDir, 'aulae.sqlite'));
sqlite?.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');
const scope = new AsyncLocalStorage();
let queue = Promise.resolve();
async function query(sql, params, rows) {
  const client = scope.getStore();
  if (!client) throw new Error('Database operation outside transaction');
  if (postgres) {
    let index = 0;
    return (await client.query(sql.replace(/\?/g, () => '$' + ++index), params)).rows;
  }
  const statement = sqlite.prepare(sql);
  return rows ? statement.all(...params) : statement.run(...params);
}
export const all = (sql, ...params) => query(sql, params, true);
export const one = async (sql, ...params) => (await all(sql, ...params))[0];
export const run = (sql, ...params) => query(sql, params, false);
export function transaction(work) {
  if (scope.getStore()) return work();
  const perform = async () => {
    const client = postgres ? await pg.connect() : sqlite;
    const control = sql => postgres ? client.query(sql) : sqlite.exec(sql);
    try {
      await control('BEGIN');
      const value = await scope.run(client, work);
      await control('COMMIT');
      return value;
    } catch (error) {
      await control('ROLLBACK');
      throw error;
    } finally {
      if (postgres) client.release();
    }
  };
  if (postgres) return perform();
  const job = queue.then(perform);
  queue = job.catch(() => {});
  return job;
}
export async function migrate() {
  await transaction(async () => {
    if (postgres) await all('SELECT pg_advisory_xact_lock(727405)');
    await run('CREATE TABLE IF NOT EXISTS migrations(name TEXT PRIMARY KEY)');
    const dir = path.join(root, 'db/migrations');
    for (const name of fs.readdirSync(dir).sort()) {
      if (await one('SELECT name FROM migrations WHERE name=?', name)) continue;
      for (const sql of fs.readFileSync(path.join(dir, name), 'utf8').split(';').map(x => x.trim()).filter(Boolean)) await run(sql);
      await run('INSERT INTO migrations VALUES(?)', name);
    }
  });
}
