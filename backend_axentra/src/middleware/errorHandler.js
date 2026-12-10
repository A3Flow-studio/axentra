import { logger } from '../config/logger.js';

export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || err.status || 500;
  logger.error({ err, status }, 'Unhandled request error');

  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
  });
}
