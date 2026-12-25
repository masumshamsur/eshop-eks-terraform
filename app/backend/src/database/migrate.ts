import { readdir, readFile } from 'node:fs/promises';
import { logger } from '../logger.js';
import { getPool } from './pool.js';

const migrationsDir = new URL('../../migrations/', import.meta.url);
const seedFile = new URL('../../seeds/products.sql', import.meta.url);

// Runs every file in migrations/ once, in order, and remembers which ones are done.
// To change the database later, add 002_something.sql. Never edit a file that already ran.
export async function migrate() {
  const client = await getPool().connect();
  try {
    // Several pods can start at the same moment. The lock lets one work while the others wait.
    await client.query('SELECT pg_advisory_lock(20261)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
    const { rows } = await client.query<{ name: string }>('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((row) => row.name));

    const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(new URL(file, migrationsDir), 'utf8');
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
      logger.info({ file }, 'migration applied');
    }

    await client.query(await readFile(seedFile, 'utf8'));
  } finally {
    // Closing this connection (true) also frees the lock, even after an error.
    client.release(true);
  }
}
