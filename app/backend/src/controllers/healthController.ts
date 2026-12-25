import type { RequestHandler } from 'express';
import { getPool, isPasswordRejected } from '../database/pool.js';
import { logger } from '../logger.js';

// "Is the process alive?" Used by the liveness probe and the ALB. It does NOT touch the
// database: restarting this pod would not repair a broken database.
export const getHealth: RequestHandler = (_req, res) => {
  res.json({ status: 'ok' });
};

// "Can this pod do real work?" Used by the readiness probe. While it fails, Kubernetes
// sends the pod no traffic, but does not restart it.
export const getReady: RequestHandler = async (_req, res) => {
  try {
    await getPool().query('SELECT 1');
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    logger.error({ err }, 'database health check failed');
    res.status(503).json({ status: 'error', database: 'unreachable' });
    if (isPasswordRejected(err)) process.kill(process.pid, 'SIGTERM'); // see pool.ts
  }
};
