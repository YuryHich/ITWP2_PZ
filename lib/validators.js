const store = require('../data/store');

const FORMATS = ['chat', 'video'];
const STATUSES = ['scheduled', 'completed', 'cancelled'];

function httpError(status, message, details) {
  const error = new Error(message);
  error.status = status;
  if (details) error.details = details;
  return error;
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseDoctor(body, { partial }) {
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  const takeString = (field, required) => {
    if (!(field in body)) {
      if (required) details.push(`${field}: обязательная непустая строка`);
      return;
    }
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      details.push(`${field}: обязательная непустая строка`);
      return;
    }
    out[field] = body[field].trim();
  };

  const takeNumber = (field, { required, min, max, integer }) => {
    if (!(field in body)) {
      if (required) details.push(`${field}: обязательное число`);
      return;
    }
    const value = body[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      details.push(`${field}: должно быть числом`);
      return;
    }
    if (integer && !Number.isInteger(value)) details.push(`${field}: должно быть целым числом`);
    if (value < min || (max != null && value > max)) details.push(`${field}: вне допустимого диапазона`);
    else out[field] = value;
  };

  takeString('fullName', !partial);
  takeString('specialty', !partial);
  if ('about' in body) {
    if (typeof body.about !== 'string') details.push('about: должна быть строка');
    else out.about = body.about.trim();
  }
  takeNumber('experienceYears', { required: !partial, min: 0, integer: true });
  takeNumber('pricePerHour', { required: !partial, min: 0 });

  if (details.length) throw httpError(400, 'Некорректные данные', details);
  return out;
}

function toMinutes(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseConsultation(body, mode) {
  const partial = mode === 'patch';
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  if ('doctorId' in body || !partial) {
    if (typeof body.doctorId !== 'number' || !Number.isInteger(body.doctorId) || !store.findDoctor(body.doctorId)) {
      details.push('doctorId: существующий идентификатор врача');
    } else {
      out.doctorId = body.doctorId;
    }
  }

  if ('patientName' in body || !partial) {
    if (typeof body.patientName !== 'string' || !body.patientName.trim()) {
      details.push('patientName: обязательная непустая строка');
    } else {
      out.patientName = body.patientName.trim();
    }
  }

  if ('date' in body || !partial) {
    if (!isIsoDate(body.date)) details.push('date: дата в формате ГГГГ-ММ-ДД');
    else out.date = body.date;
  }

  if ('startTime' in body || !partial) {
    if (toMinutes(body.startTime) == null) details.push('startTime: время ЧЧ:ММ');
    else out.startTime = body.startTime;
  }

  if ('endTime' in body || !partial) {
    if (toMinutes(body.endTime) == null) details.push('endTime: время ЧЧ:ММ');
    else out.endTime = body.endTime;
  }

  const start = toMinutes(out.startTime || body.startTime);
  const end = toMinutes(out.endTime || body.endTime);
  if (out.startTime && out.endTime && start != null && end != null && start >= end) {
    details.push('endTime: должно быть позже startTime');
  }

  if ('format' in body || !partial) {
    if (!FORMATS.includes(body.format)) details.push('format: chat или video');
    else out.format = body.format;
  }

  if ('price' in body || !partial) {
    if (typeof body.price !== 'number' || !Number.isFinite(body.price) || body.price < 0) {
      details.push('price: неотрицательное число');
    } else {
      out.price = body.price;
    }
  }

  if ('status' in body || mode === 'replace') {
    if (!STATUSES.includes(body.status)) details.push('status: scheduled, completed или cancelled');
    else out.status = body.status;
  }

  if (details.length) throw httpError(400, 'Некорректные данные', details);
  return out;
}

function parseReview(body, { partial }) {
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  if ('doctorId' in body || !partial) {
    if (typeof body.doctorId !== 'number' || !Number.isInteger(body.doctorId) || !store.findDoctor(body.doctorId)) {
      details.push('doctorId: существующий идентификатор врача');
    } else {
      out.doctorId = body.doctorId;
    }
  }

  if ('author' in body || !partial) {
    if (typeof body.author !== 'string' || !body.author.trim()) details.push('author: обязательная непустая строка');
    else out.author = body.author.trim();
  }

  if ('rating' in body || !partial) {
    if (typeof body.rating !== 'number' || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
      details.push('rating: целое число от 1 до 5');
    } else {
      out.rating = body.rating;
    }
  }

  if ('comment' in body || !partial) {
    if (typeof body.comment !== 'string' || !body.comment.trim()) details.push('comment: обязательная непустая строка');
    else out.comment = body.comment.trim();
  }

  if (details.length) throw httpError(400, 'Некорректные данные', details);
  return out;
}

function assertSlot(startTime, endTime) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start == null || end == null || start >= end) {
    throw httpError(400, 'Некорректные данные', ['endTime: должно быть позже startTime']);
  }
}

module.exports = { parseDoctor, parseConsultation, parseReview, assertSlot, httpError };
