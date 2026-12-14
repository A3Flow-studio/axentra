import { logger } from '../config/logger.js';

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || err.status || 500;
  logger.error(
    {
      event: 'unhandled_request_error',
      method: req?.method || null,
      path: req?.originalUrl || req?.url || null,
      status,
      code: err?.code || null,
      errMessage: err?.message || 'Unknown error',
      err,
    },
    'Unhandled request error'
  );

  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message,
  });
}
