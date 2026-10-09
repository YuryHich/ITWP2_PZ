const { writeLog } = require('../lib/fileLog');
const { getValidation } = require('../config/loadValidation');

function requestLogger(req, res, next) {
  const startedAt = Date.now();
  const stamp = new Date().toISOString();
  const max = getValidation().LOG_URL_MAX;
  const url = String(req.originalUrl || '').slice(0, max);
  const method = String(req.method || 'GET').slice(0, 12);
  writeLog(`[${stamp}] ${method} ${url}`);
  res.on('finish', () => {
    writeLog(`[${new Date().toISOString()}] ${method} ${url} -> ${res.statusCode} (${Date.now() - startedAt} мс)`);
  });
  next();
}

module.exports = requestLogger;
