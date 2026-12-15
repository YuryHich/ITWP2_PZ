const express = require('express');
const store = require('../../data/store');
const { parseConsultation, assertSlot, assertBookableDate, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth, requireAdmin } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

function revisionBody(req) {
  const taken = store.takeRevision(req.body);
  if (!taken.present) {
    throw httpError(400, 'Укажите номер версии записи revision целым числом от 0.');
  }
  return taken;
}

function guardEditedSlot(fields, current) {
  const status = fields.status || current.status;
  const date = fields.date || current.date;
  const start = fields.startTime || current.startTime;
  const changed = date !== current.date || start !== current.startTime;
  if (status === 'scheduled' && changed) assertBookableDate(date);
}

function viewerId(req) {
  if (!req.user || req.user.role === 'guest' || !req.user.id) return null;
  return req.user.id;
}

function hiddenFrom(req, item) {
  if (!item) return true;
  if (req.user && req.user.role === 'admin') return false;
  return !req.user || req.user.role === 'guest' || Number(item.userId) !== Number(req.user.id);
}

router.get('/', neverCrash(async (req, res) => {
  res.json(await store.queryConsultations(req.query, viewerId(req)));
}));

router.get('/:id', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const item = await store.findConsultation(req.params.id);
  if (hiddenFrom(req, item)) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

router.post('/', requireApiAuth, neverCrash(async (req, res) => {
  const fields = await parseConsultation(store.takeRevision(req.body).body, 'create');
  const item = await store.insertConsultation(fields, viewerId(req));
  res.status(201).location(`/api/consultations/${item.id}`).json({ data: item });
}));

router.post('/:id/cancel', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const item = await store.cancelConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

router.put('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const current = await store.findConsultation(req.params.id);
  if (!current) return next(httpError(404, 'Консультация не найдена'));
  const taken = revisionBody(req);
  const fields = await parseConsultation(taken.body, 'replace');
  guardEditedSlot(fields, current);
  res.json({ data: await store.replaceConsultation(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const current = await store.findConsultation(req.params.id);
  if (!current) return next(httpError(404, 'Консультация не найдена'));
  const taken = revisionBody(req);
  const fields = await parseConsultation(taken.body, 'patch');
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  if (fields.startTime || fields.endTime) {
    assertSlot(fields.startTime || current.startTime, fields.endTime || current.endTime);
  }
  guardEditedSlot(fields, current);
  res.json({ data: await store.patchConsultation(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeConsultation(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Консультация не найдена'));
  res.status(204).end();
}));

module.exports = router;
