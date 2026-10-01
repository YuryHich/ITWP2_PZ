const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/logger');
const poweredBy = require('./middleware/poweredBy');
const { attachUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');
const pages = require('./routes/pages');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.locals.formatPrice = (value) => `${Number(value)} BYN`;
app.locals.formatRating = (value) => (Number(value) ? Number(value).toFixed(1) : 'нет оценок');

// Стандартную HTML-страницу ошибок Express не показываем: ответ формирует своё middleware.
app.disable('x-powered-by');

app.use(requestLogger);
app.use(poweredBy);
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(attachUser);
app.use(pages);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MedConnect слушает http://localhost:${PORT}`);
  });
}

module.exports = app;
