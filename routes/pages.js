const express = require('express');
const store = require('../data/store');
const { formSnapshot, isPlainObject, getValidation } = require('../data/validate');
const { requireAuth, login, logout } = require('../middleware/auth');
const trimBody = require('../middleware/trimBody');
const createRateLimit = require('../middleware/rateLimit');
const { HttpError, wantsJson, neverCrash } = require('../middleware/httpError');

const router = express.Router();
const addRateLimit = createRateLimit({
  message: 'Слишком много попыток добавить карточку подряд. Подождите несколько секунд.',
});

function methodNotAllowed(allowed) {
  return neverCrash((req, res, next) => {
    res.setHeader('Allow', allowed.join(', '));
    next(HttpError.methodNotAllowed(
      `Метод ${req.method} для ${req.path} не поддерживается. Допустимо: ${allowed.join(', ')}.`,
    ));
  });
}

function ensureObjectBody(req, res, next) {
  if (!isPlainObject(req.body)) {
    return next(HttpError.badRequest('Тело запроса должно быть объектом с полями формы.'));
  }
  next();
}

function rejectUnsupportedType(req, res, next) {
  const type = String(req.headers['content-type'] || '').toLowerCase();
  if (!type) return next();
  const ok = type.includes('application/x-www-form-urlencoded')
    || type.includes('application/json');
  if (!ok) {
    return next(new HttpError(415, 'Для добавления карточки отправьте HTML-форму или JSON.', {
      code: 'UNSUPPORTED_MEDIA_TYPE',
    }));
  }
  next();
}

router.get('/', neverCrash((req, res) => {
  const notices = [];
  if (req.query && req.query.created === '1') {
    notices.push({
      type: 'success',
      text: 'Карточка врача добавлена и появилась в списке.',
    });
  }
  res.locals.notices = notices;
  res.render('index', {
    title: 'Врачи',
    doctors: store.listDoctors(),
  });
}));
router.get('/config/validation', neverCrash((req, res) => {
  res.json(getValidation());
}));
router.all('/config/validation', methodNotAllowed(['GET', 'HEAD']));

router.all('/', methodNotAllowed(['GET', 'HEAD']));

router.get('/item/:id', neverCrash((req, res, next) => {
  const id = store.parseDoctorId(req.params.id);
  if (id == null) {
    return next(HttpError.badRequest(
      'Идентификатор врача должен быть целым положительным числом без ведущих нулей.',
    ));
  }
  const doctor = store.findDoctor(id);
  if (!doctor) {
    return next(HttpError.notFound(
      'Карточка врача с таким идентификатором не найдена. Возможно, её ещё не создавали.',
    ));
  }
  res.render('item', { title: doctor.fullName, doctor });
}));
router.all('/item/:id', methodNotAllowed(['GET', 'HEAD']));

function existingDoctorKeys() {
  return store.listDoctors().map((doctor) => (
    `${String(doctor.fullName || '').trim().toLowerCase()}\n${String(doctor.specialty || '').trim().toLowerCase()}`
  ));
}

router.get('/add', requireAuth, neverCrash((req, res) => {
  res.render('add', {
    title: 'Новая карточка',
    form: formSnapshot({}),
    errors: [],
    fieldErrors: {},
    existingKeys: existingDoctorKeys(),
  });
}));

router.post(
  '/add',
  requireAuth,
  addRateLimit,
  rejectUnsupportedType,
  trimBody,
  ensureObjectBody,
  neverCrash((req, res) => {
    const { doctor, errors, fieldErrors, form } = store.addDoctor(req.body);
    if (errors.length) {
      if (wantsJson(req)) {
        return res.status(400).json({
          error: {
            status: 400,
            code: 'VALIDATION_ERROR',
            message: 'Форма содержит ошибки.',
            details: errors,
            fields: fieldErrors,
          },
        });
      }
      return res.status(400).render('add', {
        title: 'Новая карточка',
        form: form || formSnapshot(req.body),
        errors,
        fieldErrors: fieldErrors || {},
        existingKeys: existingDoctorKeys(),
      });
    }

    if (wantsJson(req)) {
      return res.status(201).json({ doctor, error: null });
    }
    res.redirect(303, '/?created=1');
  }),
);
router.all('/add', methodNotAllowed(['GET', 'HEAD', 'POST']));

router.get('/login', neverCrash((req, res) => {
  const notices = [];
  if (req.query && req.query.reason === 'auth') {
    notices.push({
      type: 'error',
      status: 401,
      text: 'Чтобы добавить карточку врача, сначала войдите.',
    });
  }
  res.locals.notices = notices;
  res.render('login', { title: 'Вход' });
}));
router.post('/login', neverCrash(login));
router.all('/login', methodNotAllowed(['GET', 'HEAD', 'POST']));

router.get('/logout', neverCrash(logout));
router.all('/logout', methodNotAllowed(['GET', 'HEAD']));

router.get('/cause-error', neverCrash((req, res, next) => {
  next(Object.assign(new Error('Демонстрационная ошибка сервера'), { status: 500 }));
}));
router.all('/cause-error', methodNotAllowed(['GET', 'HEAD']));

module.exports = router;
