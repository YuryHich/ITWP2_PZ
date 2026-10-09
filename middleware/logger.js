/**
 * Логирует метод, URL и момент запроса, а после ответа — код и длительность.
 * Пишет и в консоль, и в logs/app.txt.
 */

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
    const ms = Date.now() - startedAt;
    writeLog(`[${new Date().toISOString()}] ${method} ${url} -> ${res.statusCode} (${ms} мс)`);
  });

  next();
}

module.exports = requestLogger;
