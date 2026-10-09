const { writeError } = require('../lib/fileLog');
const { getValidation } = require('../config/loadValidation');

function isApi(req) {
  const path = req.path || '';
  const url = req.originalUrl || '';
  return path === '/api' || path.startsWith('/api/') || url.startsWith('/api');
}

function errorBody(status, message, details, code) {
  return { error: { status, code: code || 'ERROR', message, ...(details ? { details } : {}) } };
}

function publicMessage(err, status) {
  if (err && err.type === 'entity.too.large') return 'Тело запроса слишком большое.';
  if (err && err.type === 'entity.parse.failed') return 'Тело запроса не является JSON.';
  if (err && err instanceof SyntaxError && status === 400) return 'Тело запроса не является JSON.';
  if (err && err.expose && err.message) return err.message;
  if (status === 500 && err && err.message === 'Демонстрационная ошибка сервера') return err.message;
  if (status === 500) return 'Внутренняя ошибка сервера';
  return (err && err.message) || 'Ошибка запроса';
}

function normalizeStatus(err) {
  if (err && err.type === 'entity.too.large') return 413;
  if (err && err.type === 'entity.parse.failed') return 400;
  const status = Number(err && (err.status || err.statusCode)) || 500;
  if (status >= 400 && status <= 599) return status;
  return 500;
}

function fillLocals(req, res) {
  res.locals.user = res.locals.user || { name: 'Гость', role: 'guest' };
  res.locals.path = res.locals.path || '';
  res.locals.notices = res.locals.notices || [];
  res.locals.limits = res.locals.limits || getValidation();
}

function notFound(req, res) {
  fillLocals(req, res);
  if (isApi(req) || String(req.headers.accept || '').includes('application/json')) {
    return res.status(404).json(errorBody(404, 'Маршрут не найден', undefined, 'NOT_FOUND'));
  }
  res.status(404).render('404', {
    title: 'Страница не найдена',
    url: String(req.originalUrl || '').slice(0, getValidation().SHORT_URL_MAX),
  });
}

function errorHandler(err, req, res, next) {
  const status = normalizeStatus(err);
  if (status >= 500) writeError(`[${new Date().toISOString()}] ${err && (err.stack || err.message)}`);
  else writeError(`[${new Date().toISOString()}] ${status} ${err && err.message}`);
  if (res.headersSent) return next(err);

  fillLocals(req, res);
  const message = publicMessage(err, status);
  const code = (err && err.code) || require('../lib/httpError').HttpError.codeFromStatus(status);

  if (isApi(req) || String(req.headers.accept || '').includes('application/json')) {
    return res.status(status).json(errorBody(status, message, err && err.details, code));
  }

  if (status === 404) {
    return res.status(404).render('404', { title: 'Страница не найдена', url: req.originalUrl });
  }
  if (status === 500) {
    return res.status(500).render('500', { title: 'Ошибка сервера', message });
  }
  return res.status(status).render('error', {
    title: 'Ошибка',
    status,
    message,
    url: req.originalUrl,
  });
}

module.exports = { notFound, errorHandler };
