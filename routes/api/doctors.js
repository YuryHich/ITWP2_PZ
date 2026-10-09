const express = require('express');
const store = require('../../data/store');
const { parseDoctor, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

function ensureFields(fields) {
  if (!Object.keys(fields).length) throw httpError(400, 'Нет полей для обновления');
  return fields;
}

router.get('/', neverCrash(async (req, res) => {
  res.json(await store.queryDoctors(req.query));
}));

router.get('/:id/consultations', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = await store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: await store.consultationsOf(doctor.id) });
}));

router.get('/:id/reviews', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = await store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: await store.reviewsOf(doctor.id) });
}));

router.get('/:id', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = await store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: doctor });
}));

router.post('/', requireApiAuth, neverCrash(async (req, res) => {
  const fields = parseDoctor(req.body, { partial: false });
  const doctor = await store.insertDoctor(fields);
  res.status(201).location(`/api/doctors/${doctor.id}`).json({ data: doctor });
}));

router.put('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findDoctor(req.params.id))) return next(httpError(404, 'Врач не найден'));
  const fields = parseDoctor(req.body, { partial: false });
  res.json({ data: await store.replaceDoctor(req.params.id, fields) });
}));

router.patch('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findDoctor(req.params.id))) return next(httpError(404, 'Врач не найден'));
  const fields = ensureFields(parseDoctor(req.body, { partial: true }));
  res.json({ data: await store.patchDoctor(req.params.id, fields) });
}));

router.delete('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeDoctor(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Врач не найден'));
  res.status(204).end();
}));

module.exports = router;
