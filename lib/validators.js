const store = require('../data/store');
const {
  parseDoctorFields,
  parseConsultationFields,
  parseReviewFields,
  toMinutes,
  parseDoctorId,
} = require('../data/validate');
const { httpError } = require('./httpError');

function requireId(raw, label) {
  const id = store.parseId(raw);
  if (id == null) throw httpError(400, `${label}: целое положительное число без ведущих нулей`);
  return id;
}

function throwIfInvalid(parsed) {
  if (!parsed.ok) throw httpError(400, 'Некорректные данные', parsed.errors);
  return parsed.values;
}

function ensureDoctorExists(id) {
  if (!store.findDoctor(id)) {
    throw httpError(400, 'Некорректные данные', ['doctorId: врач с таким идентификатором не найден']);
  }
}

function parseDoctor(body, { partial }) {
  const values = throwIfInvalid(parseDoctorFields(body, { partial }));
  return values;
}

function parseConsultation(body, mode) {
  const values = throwIfInvalid(parseConsultationFields(body, mode));
  if (values.doctorId != null) ensureDoctorExists(values.doctorId);
  return values;
}

function parseReview(body, { partial }) {
  const values = throwIfInvalid(parseReviewFields(body, { partial }));
  if (values.doctorId != null) ensureDoctorExists(values.doctorId);
  return values;
}

function assertSlot(startTime, endTime) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start == null || end == null || start >= end) {
    throw httpError(400, 'Некорректные данные', ['Время окончания должно быть позже времени начала']);
  }
}

module.exports = {
  parseDoctor,
  parseConsultation,
  parseReview,
  assertSlot,
  httpError,
  requireId,
  parseDoctorId,
};
