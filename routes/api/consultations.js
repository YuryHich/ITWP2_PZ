const express = require('express');
const store = require('../../data/store');
const { parseConsultation, assertSlot, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth, requireAdmin } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.get('/', neverCrash((req, res) => {
  res.json(store.queryConsultations(req.query));
}));

router.get('/:id', neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const item = store.findConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

function revisionBody(req, next) {
  const taken = store.takeRevision(req.body);
  if (!taken.present) {
    next(httpError(400, 'Укажите номер версии записи revision целым числом от 0.'));
    return null;
  }
  return taken;
}

router.post('/', requireApiAuth, neverCrash((req, res) => {
  const fields = parseConsultation(store.takeRevision(req.body).body, 'create');
  const item = store.insertConsultation(fields);
  res.status(201).location(`/api/consultations/${item.id}`).json({ data: item });
}));

router.post('/:id/cancel', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const item = store.cancelConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

router.put('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findConsultation(req.params.id)) return next(httpError(404, 'Консультация не найдена'));
  const taken = revisionBody(req, next);
  if (!taken) return undefined;
  const fields = parseConsultation(taken.body, 'replace');
  res.json({ data: store.replaceConsultation(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const current = store.findConsultation(req.params.id);
  if (!current) return next(httpError(404, 'Консультация не найдена'));
  const taken = revisionBody(req, next);
  if (!taken) return undefined;
  const fields = parseConsultation(taken.body, 'patch');
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  if (fields.startTime || fields.endTime) {
    assertSlot(fields.startTime || current.startTime, fields.endTime || current.endTime);
  }
  res.json({ data: store.patchConsultation(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const result = store.removeConsultation(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Консультация не найдена'));
  res.status(204).end();
}));

module.exports = router;
