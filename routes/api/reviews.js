const express = require('express');
const store = require('../../data/store');
const { parseReview, httpError, requireId } = require('../../lib/validators');
const { requireApiAuth, requireAdmin } = require('../../middleware/auth');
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

function revisionBody(req, next) {
  const taken = store.takeRevision(req.body);
  if (!taken.present) {
    next(httpError(400, 'Укажите номер версии записи revision целым числом от 0.'));
    return null;
  }
  return taken;
}

router.post('/', requireApiAuth, neverCrash((req, res) => {
  const fields = parseReview(store.takeRevision(req.body).body, { partial: false });
  const item = store.insertReview(fields);
  res.status(201).location(`/api/reviews/${item.id}`).json({ data: item });
}));

router.put('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const taken = revisionBody(req, next);
  if (!taken) return undefined;
  const fields = parseReview(taken.body, { partial: false });
  res.json({ data: store.replaceReview(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  if (!store.findReview(req.params.id)) return next(httpError(404, 'Отзыв не найден'));
  const taken = revisionBody(req, next);
  if (!taken) return undefined;
  const fields = parseReview(taken.body, { partial: true });
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  res.json({ data: store.patchReview(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash((req, res, next) => {
  requireId(req.params.id, 'id');
  const result = store.removeReview(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Отзыв не найден'));
  res.status(204).end();
}));

module.exports = router;
