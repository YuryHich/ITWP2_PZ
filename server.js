const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/logger');
const poweredBy = require('./middleware/poweredBy');
const { attachUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');
const { neverCrash } = require('./middleware/httpError');
const { getValidation } = require('./config/loadValidation');
const { writeLog } = require('./lib/fileLog');
const pages = require('./routes/pages');

const app = express();
const PORT = process.env.PORT || 3000;
const limits = getValidation();
const bodyLimit = `${limits.BODY_LIMIT_KB}kb`;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('query parser', 'simple');
app.set('strict routing', false);

app.locals.formatPrice = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '—';
  if (Number.isInteger(amount)) return `${amount} BYN`;
  return `${amount.toFixed(2)} BYN`;
};

app.locals.formatRating = (value) => {
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating <= 0) return 'нет оценок';
  return rating.toFixed(1);
};

app.locals.fieldError = (fieldErrors, field) => (
  fieldErrors && fieldErrors[field] ? fieldErrors[field] : ''
);

// Стандартную HTML-страницу ошибок Express не показываем: ответ формирует своё middleware.
app.disable('x-powered-by');

app.use(neverCrash(requestLogger));
app.use(neverCrash(poweredBy));
app.use(express.static(path.join(__dirname, 'public'), {
  fallthrough: true,
  index: false,
  dotfiles: 'ignore',
}));
app.use(express.urlencoded({
  extended: false,
  limit: bodyLimit,
  parameterLimit: limits.PARAMETER_LIMIT,
}));
app.use(express.json({
  limit: bodyLimit,
  strict: true,
}));
app.use((req, res, next) => {
  if (req.body == null) req.body = {};
  next();
});
app.use((req, res, next) => {
  res.locals.limits = getValidation();
  next();
});
app.use(neverCrash(attachUser));
app.use(pages);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    writeLog(`MedConnect слушает http://localhost:${PORT}`);
  });
}

module.exports = app;
