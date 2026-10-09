const express = require('express');
const store = require('../../data/store');
const { httpError, requireId } = require('../../lib/validators');
const { requireApiAuth } = require('../../middleware/auth');
const { neverCrash } = require('../../lib/httpError');

const router = express.Router();

router.get('/', neverCrash(async (req, res) => {
  res.json({ data: await store.listAppointments() });
}));

router.post('/', requireApiAuth, neverCrash(async (req, res) => {
  const doctorId = store.parseId(req.body && req.body.doctorId);
  if (doctorId == null) throw httpError(400, 'Нужен doctorId существующего врача');
  const items = await store.addAppointment(doctorId, req.body.hours);
  res.status(201).json({ data: items });
}));

router.patch('/:id', requireApiAuth, neverCrash(async (req, res) => {
  requireId(req.params.id, 'id');
  const items = await store.setAppointmentHours(req.params.id, req.body && req.body.hours);
  res.json({ data: items });
}));

router.delete('/', requireApiAuth, neverCrash(async (req, res) => {
  await store.clearAppointments();
  res.status(204).end();
}));

router.delete('/:id', requireApiAuth, neverCrash(async (req, res, next) => {
  requireId(req.params.id, 'id');
  const result = await store.removeAppointment(req.params.id);
  if (result === 'missing') return next(httpError(404, 'Запись не найдена'));
  res.status(204).end();
}));

module.exports = router;
