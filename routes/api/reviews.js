const express = require('express');
const store = require('../../data/store');
const { parseReview, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.get('/', neverCrash((req, res) => {
  res.json(store.queryReviews(req.query));
}));

router.get('/:id', neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const item = store.findReview(req.params.id);
  if (!item) return next(httpError(404, 'Отзыв не найден'));
  res.json({ data: item });
}));

router.post('/', requireApiAuth, neverCrash((req, res) => {
  const fields = parseReview(req.body, { partial: false });
  const item = store.insertReview(fields);
  res.status(201).location(`/api/reviews/${item.id}`).json({ data: item });
}));

router.put('/:id', requireApiAuth, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const fields = parseReview(req.body, { partial: false });
  res.json({ data: store.replaceReview(req.params.id, fields) });
}));

router.patch('/:id', requireApiAuth, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const fields = parseReview(req.body, { partial: true });
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  res.json({ data: store.patchReview(req.params.id, fields) });
}));

router.delete('/:id', requireApiAuth, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const result = store.removeReview(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Отзыв не найден'));
  res.status(204).end();
}));

module.exports = router;
