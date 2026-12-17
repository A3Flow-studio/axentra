import { logger } from '../config/logger.js';

export function errorHandler(err, req, res, _next) {
  const isJsonParseError =
    err?.type === 'entity.parse.failed' ||
    (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400));
  const isUpstreamError = err?.name === 'AtlassianApiError';

  let status = 500;
  if (isUpstreamError) {
    status = 502;
  } else if (isJsonParseError) {
    status = 400;
  } else {
    const rawStatus = Number(err?.statusCode || err?.status);
    if (Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599) {
      status = rawStatus;
    }
  }

  logger.error(
    {
      event: 'unhandled_request_error',
      method: req?.method || null,
      path: req?.originalUrl || req?.url || null,
      status,
      upstreamStatus: isUpstreamError ? err?.statusCode || err?.status || null : undefined,
      code: err?.code || null,
      errMessage: err?.message || 'Unknown error',
      err,
    },
    'Unhandled request error'
  );

  if (status >= 500) {
    return res.status(status).json({ error: 'Internal server error' });
  }

  if (isJsonParseError) {
    return res.status(400).json({
      error: 'Invalid request payload',
      code: 'INVALID_JSON',
    });
  }

  const safeMessage =
    typeof err?.message === 'string' && err.message.trim()
      ? err.message
      : 'Request could not be completed';
  const payload = { error: safeMessage };
  if (typeof err?.code === 'string' && err.code.trim()) {
    payload.code = err.code.trim();
  }

  return res.status(status).json(payload);
}
