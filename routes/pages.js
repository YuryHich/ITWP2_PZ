const express = require('express');
const store = require('../data/store');
const { requireAuth, login, logout } = require('../middleware/auth');
const trimBody = require('../middleware/trimBody');

const router = express.Router();

router.get('/', (req, res) => {
  res.render('index', {
    title: 'Врачи',
    doctors: store.listDoctors(),
  });
});

router.get('/item/:id', (req, res, next) => {
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next();
  res.render('item', {
    title: doctor.fullName,
    doctor,
    consultations: store.consultationsOf(doctor.id),
    reviews: store.reviewsOf(doctor.id),
  });
});

router.get('/add', requireAuth, (req, res) => {
  res.render('add', { title: 'Новая карточка', form: {}, errors: [] });
});

// requireAuth и trimBody выполняются строго до обработчика: так на одном
// маршруте собирается цепочка из нескольких middleware.
router.post('/add', requireAuth, trimBody, (req, res) => {
  const { doctor, errors } = store.addDoctor(req.body);
  if (errors.length) {
    return res.status(400).render('add', {
      title: 'Новая карточка',
      form: req.body,
      errors,
    });
  }
  res.redirect('/');
});

router.get('/login', (req, res) => {
  res.render('login', { title: 'Вход' });
});

router.post('/login', login);
router.get('/logout', logout);

router.get('/cause-error', (req, res, next) => {
  next(Object.assign(new Error('Демонстрационная ошибка сервера'), { status: 500 }));
});

module.exports = router;
