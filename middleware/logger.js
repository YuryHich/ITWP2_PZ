/**
 * Логирует метод, URL и момент запроса, а после ответа — код и длительность.
 * Подключается первым, чтобы в журнал попадали и страницы, и статика.
 */
function requestLogger(req, res, next) {
  const startedAt = Date.now();
  const stamp = new Date().toISOString();
  console.log(`[${stamp}] ${req.method} ${req.originalUrl}`);

  res.on('finish', () => {
    const ms = Date.now() - startedAt;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms} мс)`);
  });

  next();
}

module.exports = requestLogger;
