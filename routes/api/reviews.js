const express = require('express');
const store = require('../../data/store');
const { parseReview, httpError, requireId } = require('../../lib/validators');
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

router.get('/', neverCrash(async (req, res) => {
  res.json(await store.queryReviews(req.query));
}));

router.get('/:id', neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const item = await store.findReview(req.params.id);
  if (!item) return next(httpError(404, 'Отзыв не найден'));
  res.json({ data: item });
}));

router.post('/', requireApiAuth, neverCrash(async (req, res) => {
  const fields = await parseReview(store.takeRevision(req.body).body, { partial: false });
  const item = await store.insertReview(fields);
  res.status(201).location(`/api/reviews/${item.id}`).json({ data: item });
}));

router.put('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findReview(req.params.id))) return next(httpError(404, 'Отзыв не найден'));
  const taken = revisionBody(req);
  const fields = await parseReview(taken.body, { partial: false });
  res.json({ data: await store.replaceReview(req.params.id, fields, taken.revision) });
}));

router.patch('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  if (!(await store.findReview(req.params.id))) return next(httpError(404, 'Отзыв не найден'));
  const taken = revisionBody(req);
  const fields = await parseReview(taken.body, { partial: true });
  if (!Object.keys(fields).length) return next(httpError(400, 'Нет полей для обновления'));
  res.json({ data: await store.patchReview(req.params.id, fields, taken.revision) });
}));

router.delete('/:id', requireAdmin, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeReview(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Отзыв не найден'));
  res.status(204).end();
}));

module.exports = router;
