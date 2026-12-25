import { pinoHttp } from 'pino-http';
import { logger } from '../logger.js';

// One log line per request: method, url, status, time. No headers and no body, because
// they can contain personal data. Health checks are skipped: they come every few seconds.
export const requestLogger = pinoHttp({
  logger,
  autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
});
