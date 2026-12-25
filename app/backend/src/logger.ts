import { pino } from 'pino';

// Structured logging: every line is one JSON object, so CloudWatch can search its fields.
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: { level: (label) => ({ level: label }) }, // "error" instead of 50
});
