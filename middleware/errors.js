/**
 * 404 — отдельное middleware без аргумента ошибки: оно срабатывает,
 * когда ни один маршрут не отправил ответ.
 * 500 — error-handling middleware с четырьмя параметрами. Express узнаёт его
 * именно по числу аргументов и передаёт сюда всё, что ушло в next(err).
 */

const { wantsJson, shortUrl } = require('./httpError');

const TITLES = {
  400: 'Некорректный запрос',
  401: 'Нужна авторизация',
  403: 'Нет доступа',
  404: 'Страница не найдена',
  405: 'Метод не поддерживается',
  413: 'Слишком большой запрос',
  415: 'Неподдерживаемый формат',
  429: 'Слишком много запросов',
  500: 'Ошибка сервера',
};

const FALLBACK = {
  400: 'Запрос составлен некорректно.',
  401: 'Чтобы выполнить это действие, нужно войти.',
  403: 'Недостаточно прав для этого действия.',
  404: 'Такой страницы нет.',
  405: 'Этот HTTP-метод для адреса не поддерживается.',
  413: 'Тело запроса слишком большое.',
  415: 'Этот тип содержимого сервер не принимает.',
  429: 'Слишком много попыток подряд. Подождите немного.',
  500: 'Внутренняя ошибка сервера',
};

function publicMessage(err, status) {
  if (status === 500 && err && err.message === 'Демонстрационная ошибка сервера') {
    return err.message;
  }
  if (err && err.type === 'entity.too.large') return FALLBACK[413];
  if (err && err.type === 'entity.parse.failed') {
    return 'Тело запроса содержит некорректный JSON.';
  }
  if (err && err instanceof SyntaxError && status === 400) {
    return 'Тело запроса содержит некорректный JSON.';
  }
  if (err && err.name === 'HttpError' && err.expose && err.message) return err.message;
  if (err && err.expose && status < 500 && err.message) return err.message;
  return FALLBACK[status] || FALLBACK[500];
}

function normalizeStatus(err) {
  if (err && err.type === 'entity.too.large') return 413;
  if (err && err.type === 'entity.parse.failed') return 400;
  if (err && err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400)) return 400;
  const status = Number(err && (err.status || err.statusCode)) || 500;
  if (status >= 400 && status <= 599) return status;
  return 500;
}

function viewFor(status) {
  if (status === 404) return '404';
  if (status === 500) return '500';
  return 'error';
}

function notFound(req, res) {
  const status = 404;
  const payload = {
    title: TITLES[404],
    status,
    url: shortUrl(req.originalUrl),
    message: 'Адрес не совпал ни с одним маршрутом. Это ответ middleware, которое стоит после всех страниц.',
  };

  if (wantsJson(req)) {
    return res.status(status).json({
      error: { status, code: 'NOT_FOUND', message: payload.message, path: payload.url },
    });
  }

  res.status(status).render('404', payload);
}

function errorHandler(err, req, res, next) {
  const statusForLog = normalizeStatus(err);
  if (statusForLog >= 500) {
    console.error(`[${new Date().toISOString()}] ${err && (err.stack || err.message) || err}`);
  } else {
    console.error(`[${new Date().toISOString()}] ${statusForLog} ${err && err.message}`);
  }
  if (res.headersSent) return next(err);

  res.locals.user = res.locals.user || { name: 'Гость', role: 'guest' };
  res.locals.path = res.locals.path || '';
  res.locals.notices = res.locals.notices || [];

  const status = normalizeStatus(err);
  const message = publicMessage(err, status);
  const code = (err && err.code) || require('./httpError').HttpError.codeFromStatus(status);
  const url = shortUrl(req.originalUrl);

  if (wantsJson(req)) {
    return res.status(status).json({
      error: {
        status,
        code,
        message,
        details: err && err.details ? err.details : undefined,
      },
    });
  }

  const view = viewFor(status);
  const payload = {
    title: TITLES[status] || 'Ошибка',
    status,
    message,
    url,
    hint: status === 404 ? message : undefined,
  };

  res.status(status).render(view, payload, (renderErr, html) => {
    if (renderErr) {
      console.error(`[${new Date().toISOString()}] render failed`, renderErr);
      if (!res.headersSent) {
        res.status(500).type('text/plain; charset=utf-8').send('Внутренняя ошибка сервера');
      }
      return;
    }
    res.send(html);
  });
}

module.exports = { notFound, errorHandler };
