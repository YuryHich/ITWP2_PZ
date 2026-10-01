const express = require('express');
const store = require('../../data/store');
const { parseReview, httpError } = require('../../lib/validators');

const router = express.Router();

router.get('/', (req, res) => {
  res.json(store.queryReviews(req.query));
});

router.get('/:id', (req, res, next) => {
  const item = store.findReview(req.params.id);
  if (!item) return next(httpError(404, 'Отзыв не найден'));
  res.json({ data: item });
});

router.post('/', (req, res) => {
  const fields = parseReview(req.body, { partial: false });
  const item = store.insertReview(fields);
  res.status(201).location(`/api/reviews/${item.id}`).json({ data: item });
});

router.put('/:id', (req, res, next) => {
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const fields = parseReview(req.body, { partial: false });
  res.json({ data: store.replaceReview(req.params.id, fields) });
});

router.patch('/:id', (req, res, next) => {
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const fields = parseReview(req.body, { partial: true });
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  res.json({ data: store.patchReview(req.params.id, fields) });
});

router.delete('/:id', (req, res, next) => {
  const result = store.removeReview(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Отзыв не найден'));
  res.status(204).end();
});

module.exports = router;
