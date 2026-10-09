/** Срезает пробелы у строковых полей тела, чтобы валидация видела уже очищенный ввод. */
const { getValidation } = require('../config/loadValidation');

function trimBody(req, res, next) {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return next();
  }

  const max = getValidation().FIELD_SLICE_MAX;
  for (const key of Object.keys(body)) {
    if (typeof body[key] === 'string') {
      if (body[key].length > max) {
        body[key] = body[key].slice(0, max);
      }
      body[key] = body[key].trim();
    }
  }
  next();
}

module.exports = trimBody;
