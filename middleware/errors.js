/**
 * 404 — отдельное middleware без аргумента ошибки: оно срабатывает,
 * когда ни один маршрут не отправил ответ.
 * 500 — error-handling middleware с четырьмя параметрами. Express узнаёт его
 * именно по числу аргументов и передаёт сюда всё, что ушло в next(err).
 */

function notFound(req, res) {
  res.status(404).render('404', {
    title: 'Страница не найдена',
    url: req.originalUrl,
  });
}

function errorHandler(err, req, res, next) {
  console.error(`[${new Date().toISOString()}] ${err.stack || err.message}`);
  if (res.headersSent) return next(err);

  res.locals.user = res.locals.user || { name: 'Гость', role: 'guest' };
  res.locals.path = res.locals.path || '';

  res.status(err.status || 500).render('500', {
    title: 'Ошибка сервера',
    message: err.message || 'Внутренняя ошибка сервера',
  });
}

module.exports = { notFound, errorHandler };
