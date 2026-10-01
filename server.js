const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/logger');
const poweredBy = require('./middleware/poweredBy');
const { attachUser } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');
const pages = require('./routes/pages');
const doctorsApi = require('./routes/api/doctors');
const consultationsApi = require('./routes/api/consultations');
const reviewsApi = require('./routes/api/reviews');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.locals.formatPrice = (value) => `${Number(value)} BYN`;
app.locals.formatRating = (value) => (Number(value) ? Number(value).toFixed(1) : 'нет оценок');
app.locals.consultationStatus = {
  scheduled: 'назначена',
  completed: 'завершена',
  cancelled: 'отменена',
};
app.locals.consultationFormat = { video: 'видео', chat: 'чат' };

// Стандартную HTML-страницу ошибок Express не показываем: ответ формирует своё middleware.
app.disable('x-powered-by');

app.use(requestLogger);
app.use(poweredBy);
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(attachUser);

app.get('/api', (req, res) => {
  res.json({
    data: {
      doctors: '/api/doctors',
      consultations: '/api/consultations',
      reviews: '/api/reviews',
      docs: '/api-docs',
    },
  });
});
app.use('/api/doctors', doctorsApi);
app.use('/api/consultations', consultationsApi);
app.use('/api/reviews', reviewsApi);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'MedConnect API' }));
app.use(pages);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MedConnect слушает http://localhost:${PORT}`);
  });
}

module.exports = app;
