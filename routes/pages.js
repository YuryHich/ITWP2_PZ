const express = require('express');
const store = require('../data/store');
const { requireAuth, login, logout } = require('../middleware/auth');
const trimBody = require('../middleware/trimBody');
const { neverCrash, httpError } = require('../lib/httpError');

const router = express.Router();

function existingDoctorKeys() {
  return store.listDoctors().map((doctor) => (
    `${String(doctor.fullName || '').trim().toLowerCase()}\n${String(doctor.specialty || '').trim().toLowerCase()}`
  ));
}

router.get('/', neverCrash((req, res) => {
  res.render('index', {
    title: 'Врачи',
    doctors: store.listDoctors(),
  });
}));

router.get('/item/:id', neverCrash((req, res, next) => {
  if (store.parseId(req.params.id) == null) {
    return next(httpError(400, 'Идентификатор врача должен быть целым положительным числом без ведущих нулей.'));
  }
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Карточка врача с таким идентификатором не найдена.'));
  res.render('item', {
    title: doctor.fullName,
    doctor,
    consultations: store.consultationsOf(doctor.id),
    reviews: store.reviewsOf(doctor.id),
  });
}));

router.get('/add', requireAuth, neverCrash((req, res) => {
  res.render('add', {
    title: 'Новая карточка',
    form: {},
    errors: [],
    existingKeys: existingDoctorKeys(),
  });
}));

router.post('/add', requireAuth, trimBody, neverCrash((req, res) => {
  const { errors, form } = store.addDoctor(req.body);
  if (errors.length) {
    return res.status(400).render('add', {
      title: 'Новая карточка',
      form: form || req.body,
      errors,
      existingKeys: existingDoctorKeys(),
    });
  }
  res.redirect('/');
}));

router.get('/login', neverCrash((req, res) => {
  const notices = [];
  if (req.query && req.query.reason === 'auth') {
    notices.push({ type: 'error', status: 401, text: 'Чтобы добавить карточку врача, сначала войдите.' });
  }
  res.locals.notices = notices;
  res.render('login', { title: 'Вход' });
}));

router.post('/login', neverCrash(login));
router.get('/logout', neverCrash(logout));

router.get('/cause-error', neverCrash((req, res, next) => {
  next(Object.assign(new Error('Демонстрационная ошибка сервера'), { status: 500 }));
}));

module.exports = router;
