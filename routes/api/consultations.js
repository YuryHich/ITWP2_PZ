const express = require('express');
const store = require('../../data/store');
const { parseConsultation, assertSlot, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.get('/', neverCrash(async (req, res) => {
  res.json(await store.queryConsultations(req.query));
}));

router.get('/:id', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const item = await store.findConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

router.post('/', requireApiAuth, neverCrash(async (req, res) => {
  const fields = await parseConsultation(req.body, 'create');
  const item = await store.insertConsultation(fields);
  res.status(201).location(`/api/consultations/${item.id}`).json({ data: item });
}));

router.post('/:id/cancel', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const item = await store.cancelConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
}));

router.put('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findConsultation(req.params.id))) return next(httpError(404, 'Консультация не найдена'));
  const fields = await parseConsultation(req.body, 'replace');
  res.json({ data: await store.replaceConsultation(req.params.id, fields) });
}));

router.patch('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const current = await store.findConsultation(req.params.id);
  if (!current) return next(httpError(404, 'Консультация не найдена'));
  const fields = await parseConsultation(req.body, 'patch');
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  if (fields.startTime || fields.endTime) {
    assertSlot(fields.startTime || current.startTime, fields.endTime || current.endTime);
  }
  res.json({ data: await store.patchConsultation(req.params.id, fields) });
}));

router.delete('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeConsultation(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Консультация не найдена'));
  res.status(204).end();
}));

module.exports = router;
