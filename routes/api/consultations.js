const express = require('express');
const store = require('../../data/store');
const { parseConsultation, assertSlot, httpError } = require('../../lib/validators');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(store.queryConsultations(req.query));
});

router.get('/:id', (req, res, next) => {
  const item = store.findConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
});

router.post('/', (req, res) => {
  const fields = parseConsultation(req.body, 'create');
  const item = store.insertConsultation(fields);
  res.status(201).location(`/api/consultations/${item.id}`).json({ data: item });
});

router.post('/:id/cancel', (req, res, next) => {
  const item = store.cancelConsultation(req.params.id);
  if (!item) return next(httpError(404, 'Консультация не найдена'));
  res.json({ data: item });
});

router.put('/:id', (req, res, next) => {
  if (!store.findConsultation(req.params.id)) return next(httpError(404, 'Консультация не найдена'));
  const fields = parseConsultation(req.body, 'replace');
  res.json({ data: store.replaceConsultation(req.params.id, fields) });
});

router.patch('/:id', (req, res, next) => {
  const current = store.findConsultation(req.params.id);
  if (!current) return next(httpError(404, 'Консультация не найдена'));
  const fields = parseConsultation(req.body, 'patch');
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  if (fields.startTime || fields.endTime) {
    assertSlot(fields.startTime || current.startTime, fields.endTime || current.endTime);
  }
  res.json({ data: store.patchConsultation(req.params.id, fields) });
});

router.delete('/:id', (req, res, next) => {
  const result = store.removeConsultation(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Консультация не найдена'));
  res.status(204).end();
});

module.exports = router;
