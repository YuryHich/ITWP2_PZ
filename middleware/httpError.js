const { getValidation } = require('../config/loadValidation');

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
      413: 'PAYLOAD_TOO_LARGE',
      415: 'UNSUPPORTED_MEDIA_TYPE',
      429: 'TOO_MANY_REQUESTS',
      500: 'INTERNAL_ERROR',
    };
    return codes[status] || 'ERROR';
  }

  static badRequest(message, extra) {
    return new HttpError(400, message, extra);
  }

  static unauthorized(message, extra) {
    return new HttpError(401, message, extra);
  }

  static notFound(message, extra) {
    return new HttpError(404, message, extra);
  }

  static methodNotAllowed(message, extra) {
    return new HttpError(405, message, extra);
  }
}

function wantsJson(req) {
  const type = String(req.headers['content-type'] || '').toLowerCase();
  const accept = String(req.headers.accept || '').toLowerCase();
  if (type.includes('application/json')) return true;
  if (accept.includes('application/json') && !accept.includes('text/html')) return true;
  return false;
}

function neverCrash(middleware) {
  return function wrappedMiddleware(req, res, next) {
    try {
      const result = middleware(req, res, next);
      if (result && typeof result.then === 'function') {
        result.catch(next);
      }
    } catch (err) {
      next(err);
    }
  };
}

function shortUrl(url) {
  const value = String(url || '');
  const max = getValidation().SHORT_URL_MAX;
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

module.exports = { HttpError, wantsJson, neverCrash, shortUrl };
