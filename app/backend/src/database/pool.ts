import { readFileSync } from 'node:fs';
import pg from 'pg';
import { databaseConfig } from '../config.js';
import { logger } from '../logger.js';

// A pool keeps a few database connections open and reuses them. Opening a new connection
// for every request would be slow, and RDS allows only a limited number.
let pool: pg.Pool | undefined;

export function getPool(): pg.Pool {
  if (!pool) {
    const { caPath, ...config } = databaseConfig();
    pool = new pg.Pool({
      ...config,
      ssl: caPath ? { ca: readFileSync(caPath, 'utf8') } : undefined,
      max: 5, // per pod: 3 pods x 5 = 15 connections
      connectionTimeoutMillis: 5000,
    });
    // An idle connection can break (for example when RDS restarts). The pool replaces it.
    pool.on('error', (err) => logger.error({ err }, 'idle database connection failed'));
  }
  return pool;
}

export async function closePool() {
  await pool?.end();
  pool = undefined;
}

// Runs a group of queries as ONE unit: all of them are saved, or none of them.
export async function withTransaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {}); // the connection may be gone already
    throw err;
  } finally {
    client.release();
  }
}

// RDS changes the managed password every 7 days. External Secrets Operator updates the
// Kubernetes Secret, but a running container keeps its old environment variables.
// The server exits on this error (28P01 = wrong password), Kubernetes restarts the
// container, and it starts with the new password.
export function isPasswordRejected(err: unknown): boolean {
  return (err as { code?: string } | undefined)?.code === '28P01';
}
