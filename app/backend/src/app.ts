import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import { requestLogger } from './middleware/requestLogger.js';
import { createRoutes } from './routes/index.js';

// Kept apart from server.ts, so the tests can use the app without opening a port.
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestLogger);
  app.use(express.json({ limit: '20kb' }));
  app.use('/api', createRoutes());
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
