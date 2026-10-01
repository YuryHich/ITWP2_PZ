/**
 * 404 — отдельное middleware без аргумента ошибки: оно срабатывает,
 * когда ни один маршрут не отправил ответ.
 * 500 — error-handling middleware с четырьмя параметрами. Express узнаёт его
 * именно по числу аргументов и передаёт сюда всё, что ушло в next(err).
 */

function isApi(req) {
  return req.path === '/api' || req.path.startsWith('/api/');
}

function errorBody(status, message, details) {
  return { error: { status, message, ...(details ? { details } : {}) } };
}

function notFound(req, res) {
  if (isApi(req)) {
    return res.status(404).json(errorBody(404, 'Маршрут не найден'));
  }
  res.status(404).render('404', {
    title: 'Страница не найдена',
    url: req.originalUrl,
  });
}

function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ${err.stack || err.message}`);
  if (res.headersSent) return next(err);

  let status = err.status || 500;
  let message = err.message || 'Внутренняя ошибка сервера';
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Тело запроса не является JSON';
  }
  if (status === 500 && !err.status) message = 'Внутренняя ошибка сервера';

  if (isApi(req)) {
    return res.status(status).json(errorBody(status, message, err.details));
  }

  res.locals.user = res.locals.user || { name: 'Гость', role: 'guest' };
  res.locals.path = res.locals.path || '';

  if (status === 404) {
    return res.status(404).render('404', { title: 'Страница не найдена', url: req.originalUrl });
  }

  res.status(status).render('500', { title: 'Ошибка сервера', message });
}

module.exports = { notFound, errorHandler };
