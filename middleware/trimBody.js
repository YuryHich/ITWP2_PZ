/** Срезает пробелы у строковых полей тела, чтобы валидация видела уже очищенный ввод. */
function trimBody(req, res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const key of Object.keys(req.body)) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = req.body[key].trim();
      }
    }
  }
  next();
}

module.exports = trimBody;
