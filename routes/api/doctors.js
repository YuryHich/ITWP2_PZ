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

function revisionBody(req) {
  const taken = store.takeRevision(req.body);
  if (!taken.present) {
    throw httpError(400, 'Укажите номер версии записи revision целым числом от 0.');
  }
  return taken;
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

router.post('/', requireAdmin, neverCrash(async (req, res) => {
  const fields = parseDoctor(store.takeRevision(req.body).body, { partial: false });
  const doctor = await store.insertDoctor(fields);
  res.status(201).location(`/api/doctors/${doctor.id}`).json({ data: doctor });
}));

router.put('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findDoctor(req.params.id))) return next(httpError(404, 'Врач не найден'));
  const taken = revisionBody(req);
  const fields = parseDoctor(taken.body, { partial: false });
  res.json({ data: await store.replaceDoctor(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findDoctor(req.params.id))) return next(httpError(404, 'Врач не найден'));
  const taken = revisionBody(req);
  const fields = ensureFields(parseDoctor(taken.body, { partial: true }));
  res.json({ data: await store.patchDoctor(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeDoctor(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Врач не найден'));
  res.status(204).end();
}));

module.exports = router;
