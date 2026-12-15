require('dotenv').config();
const path = require('path');
const express = require('express');
const requestLogger = require('./middleware/logger');
const poweredBy = require('./middleware/poweredBy');
const { attachUser, openApiSession, closeApiSession } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errors');
const { neverCrash } = require('./lib/httpError');
const { getValidation } = require('./config/loadValidation');
const { writeLog } = require('./lib/fileLog');
const pages = require('./routes/pages');
const doctorsApi = require('./routes/api/doctors');
const consultationsApi = require('./routes/api/consultations');
const reviewsApi = require('./routes/api/reviews');
const authApi = require('./routes/api/auth');
const store = require('./data/store');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');
const createRateLimit = require('./middleware/rateLimit');

const app = express();
const PORT = process.env.PORT || 3000;
const limits = getValidation();
const bodyLimit = `${limits.BODY_LIMIT_KB}kb`;
const writeLimit = createRateLimit({
  message: 'Слишком много записывающих запросов подряд. Подождите несколько секунд.',
});

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('query parser', 'simple');

app.locals.formatPrice = (value) => `${Number(value)} BYN`;
app.locals.formatRating = (value) => (Number(value) ? Number(value).toFixed(1) : 'нет оценок');
app.locals.consultationStatus = {
  scheduled: 'назначена',
  completed: 'завершена',
  cancelled: 'отменена',
};
app.locals.consultationFormat = { video: 'видео', chat: 'чат' };

app.disable('x-powered-by');

app.use(neverCrash(requestLogger));
app.use(neverCrash(poweredBy));
app.use(express.static(path.join(__dirname, 'public'), { fallthrough: true, index: false, dotfiles: 'ignore' }));
app.use(express.urlencoded({ extended: false, limit: bodyLimit, parameterLimit: limits.PARAMETER_LIMIT }));
app.use(express.json({ limit: bodyLimit, strict: true }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use((req, res, next) => {
  res.locals.limits = getValidation();
  next();
});
app.use(neverCrash(attachUser));

app.get('/config/validation', (req, res) => {
  res.json(getValidation());
});

app.get('/api', (req, res) => {
  res.json({
    data: {
      doctors: '/api/doctors',
      consultations: '/api/consultations',
      reviews: '/api/reviews',
      auth: '/api/auth',
      docs: '/api-docs',
    },
  });
});
app.get('/api/session', neverCrash(openApiSession));
app.delete('/api/session', neverCrash(closeApiSession));
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return writeLimit(req, res, next);
  next();
});
app.use('/api/auth', authApi);
app.use('/api/doctors', doctorsApi);
app.use('/api/consultations', consultationsApi);
app.use('/api/reviews', reviewsApi);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'MedConnect API' }));
app.use(pages);

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
  store.initDatabase()
    .then(() => require('./data/users').ensureDemoUsers())
    .then(() => {
      app.listen(PORT, () => {
        writeLog(`MedConnect слушает http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      writeLog(`Нет соединения с PostgreSQL: ${err.message}`);
      process.exit(1);
    });
}

module.exports = app;
