/** Срезает пробелы у строковых полей тела, чтобы валидация видела уже очищенный ввод. */
function trimBody(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next();
  }

  for (const key of Object.keys(body)) {
    if (typeof body[key] === 'string') {
      if (body[key].length > 20000) {
        body[key] = body[key].slice(0, 20000);
      }
      body[key] = body[key].trim();
    }
  }
  next();
}

module.exports = trimBody;
