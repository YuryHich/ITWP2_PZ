class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.expose = extra.expose !== false;
    this.code = extra.code || HttpError.codeFromStatus(status);
    this.details = extra.details;
  }

  static codeFromStatus(status) {
    const codes = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      405: 'METHOD_NOT_ALLOWED',
      409: 'CONFLICT',
      413: 'PAYLOAD_TOO_LARGE',
      415: 'UNSUPPORTED_MEDIA_TYPE',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_ERROR',
    };
    return codes[status] || 'ERROR';
  }
}

function httpError(status, message, details) {
  return new HttpError(status, message, { details });
}

function neverCrash(middleware) {
  return function wrappedMiddleware(req, res, next) {
    try {
      const result = middleware(req, res, next);
      if (result && typeof result.then === 'function') result.catch(next);
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { HttpError, httpError, neverCrash };
