const express = require('express');
const store = require('../../data/store');
const { parseDoctor, httpError, requireId } = require('../../lib/validators');
const { requireAdmin } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

function ensureFields(fields) {
  if (!Object.keys(fields).length) throw httpError(400, 'Нет полей для обновления');
  return fields;
}

router.get('/', neverCrash((req, res) => {
  res.json(store.queryDoctors(req.query));
}));

router.get('/:id/consultations', neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: store.consultationsOf(doctor.id) });
}));

router.get('/:id/reviews', neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: store.reviewsOf(doctor.id) });
}));

router.get('/:id', neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Врач не найден'));
  res.json({ data: doctor });
}));

function revisionBody(req, res, next) {
  const taken = store.takeRevision(req.body);
  if (!taken.present) {
    next(httpError(400, 'Укажите номер версии записи revision целым числом от 0.'));
    return null;
  }
  return taken;
}

router.post('/', requireAdmin, neverCrash((req, res) => {
  const fields = parseDoctor(store.takeRevision(req.body).body, { partial: false });
  const doctor = store.insertDoctor(fields);
  res.status(201).location(`/api/doctors/${doctor.id}`).json({ data: doctor });
}));

router.put('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findDoctor(req.params.id)) return next(httpError(404, 'Врач не найден'));
  const taken = revisionBody(req, res, next);
  if (!taken) return undefined;
  const fields = parseDoctor(taken.body, { partial: false });
  res.json({ data: store.replaceDoctor(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findDoctor(req.params.id)) return next(httpError(404, 'Врач не найден'));
  const taken = revisionBody(req, res, next);
  if (!taken) return undefined;
  const fields = ensureFields(parseDoctor(taken.body, { partial: true }));
  res.json({ data: store.patchDoctor(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const result = store.removeDoctor(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Врач не найден'));
  res.status(204).end();
}));

module.exports = router;
