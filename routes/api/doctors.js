const express = require('express');
const store = require('../../data/store');
const { parseDoctor, httpError } = require('../../lib/validators');

const router = express.Router();

function ensureFields(fields) {
  if (!Object.keys(fields).length) throw httpError(400, 'Нет полей для обновления');
  return fields;
}

router.get('/', (req, res) => {
  res.json(store.queryDoctors(req.query));
});

router.get('/:id/consultations', (req, res, next) => {
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: store.consultationsOf(doctor.id) });
});

router.get('/:id/reviews', (req, res, next) => {
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: store.reviewsOf(doctor.id) });
});

router.get('/:id', (req, res, next) => {
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: doctor });
});

router.post('/', (req, res) => {
  const fields = parseDoctor(req.body, { partial: false });
  const doctor = store.insertDoctor(fields);
  res.status(201).location(`/api/doctors/${doctor.id}`).json({ data: doctor });
});

router.put('/:id', (req, res, next) => {
  if (!store.findDoctor(req.params.id)) return next(httpError(404, 'Врач не найден'));
  const fields = parseDoctor(req.body, { partial: false });
  res.json({ data: store.replaceDoctor(req.params.id, fields) });
});

router.patch('/:id', (req, res, next) => {
  if (!store.findDoctor(req.params.id)) return next(httpError(404, 'Врач не найден'));
  const fields = ensureFields(parseDoctor(req.body, { partial: true }));
  res.json({ data: store.patchDoctor(req.params.id, fields) });
});

router.delete('/:id', (req, res, next) => {
  const result = store.removeDoctor(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Врач не найден'));
  res.status(204).end();
});

module.exports = router;
