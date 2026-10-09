/**
 * Логирует метод, URL и момент запроса, а после ответа — код и длительность.
 * Подключается первым, чтобы в журнал попадали и страницы, и статика.
 */
function requestLogger(req, res, next) {
  const startedAt = Date.now();
  const stamp = new Date().toISOString();
  const url = String(req.originalUrl || '').slice(0, 300);
  const method = String(req.method || 'GET').slice(0, 12);
  console.log(`[${stamp}] ${method} ${url}`);

  res.on('finish', () => {
    const ms = Date.now() - startedAt;
    console.log(`[${new Date().toISOString()}] ${method} ${url} -> ${res.statusCode} (${ms} мс)`);
  });

  next();
}

module.exports = requestLogger;
