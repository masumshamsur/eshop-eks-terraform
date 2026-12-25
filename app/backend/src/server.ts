import { createApp } from './app.js';
import { port } from './config.js';
import { migrate } from './database/migrate.js';
import { closePool } from './database/pool.js';
import { logger } from './logger.js';

try {
  await migrate();
} catch (err) {
  // Without a database the app is useless. Exit, and let Kubernetes (or Docker) try again.
  logger.fatal({ err }, 'could not prepare the database');
  process.exit(1);
}

const server = createApp().listen(port, () => logger.info({ port }, 'eShop backend listening'));

// Kubernetes sends SIGTERM before it stops a pod. Finish the open requests, then exit.
process.on('SIGTERM', () => {
  logger.info('stopping');
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref(); // don't wait forever
});
