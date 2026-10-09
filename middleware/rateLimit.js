const { httpError } = require('../lib/httpError');
const { getValidation } = require('../config/loadValidation');

function createRateLimit({ message }) {
  const hits = new Map();
  return function rateLimit(req, res, next) {
    const { RATE_LIMIT_WINDOW_MS: windowMs, RATE_LIMIT_MAX: max } = getValidation();
    const now = Date.now();
    const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'unknown';
    const recent = (hits.get(ip) || []).filter((stamp) => now - stamp < windowMs);
    if (recent.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return next(httpError(429, message));
    }
    recent.push(now);
    hits.set(ip, recent);
    next();
  };
}

module.exports = createRateLimit;
