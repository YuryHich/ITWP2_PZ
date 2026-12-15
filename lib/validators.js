const store = require('../data/store');
const { getValidation } = require('../config/loadValidation');
const { httpError } = require('./httpError');

const FORMATS = ['chat', 'video'];
const STATUSES = ['scheduled', 'completed', 'cancelled'];
const NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:\.\d{1,2})?$/;

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function requireId(raw, label) {
  const id = store.parseId(raw);
  if (id == null) throw httpError(400, `${label}: целое положительное число без ведущих нулей`);
  return id;
}

function rejectUnsafe(value, field, details) {
  if (/[\u0000-\u001F\u007F]/.test(value) || /[<>]/.test(value) || /https?:\/\/|www\./i.test(value)) {
    details.push(`${field}: недопустимые символы или ссылка`);
    return true;
  }
  return false;
}

function parseDoctor(body, { partial }) {
  const limits = getValidation();
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  const takeString = (field, required, max) => {
    if (!(field in body)) {
      if (required) details.push(`${field}: обязательная непустая строка`);
      return;
    }
    if (typeof body[field] !== 'string' || !body[field].trim()) {
      details.push(`${field}: обязательная непустая строка`);
      return;
    }
    const value = body[field].trim();
    if (value.length > max) {
      details.push(`${field}: не длиннее ${max} символов`);
      return;
    }
    if (rejectUnsafe(value, field, details)) return;
    if (field === 'fullName' && !NAME_RE.test(value)) {
      details.push('fullName: имя и фамилия буквами, можно отчество, дефис, точку и апостроф');
      return;
    }
    if (field === 'specialty' && (value.length < 2 || !SPECIALTY_RE.test(value))) {
      details.push('specialty: буквы, цифры, пробел и дефис');
      return;
    }
    out[field] = value;
  };

  const takeNumber = (field, { required, min, max, integer, rangeText, formatText }) => {
    if (!(field in body) || body[field] === '' || body[field] == null) {
      if (required) {
        details.push(field === 'experienceYears' ? 'Укажите стаж' : 'Укажите стоимость часа');
      }
      return;
    }
    const raw = body[field];
    let text = typeof raw === 'number' && Number.isFinite(raw)
      ? String(raw)
      : String(raw ?? '').trim();
    if (text.startsWith('+')) text = text.slice(1);
    const numeric = Number(String(text).replace(',', '.'));
    if (Number.isFinite(numeric) && numeric === 0) text = '0';
    const value = Number(String(text).replace(',', '.'));
    if (Number.isFinite(value)) {
      if (value < min || (max != null && value > max)) {
        details.push(rangeText || `${field}: от ${min} до ${max}`);
        return;
      }
      const frac = String(text).replace(',', '.').split('.')[1];
      if (integer && (!Number.isInteger(value) || !/^(0|[1-9]\d*)$/.test(text))) {
        details.push(formatText || `${field}: целое число без ведущих нулей`);
        return;
      }
      if (!integer && ((frac && frac.length > 2) || !/^(0|[1-9]\d*)(?:\.\d{1,2})?$/.test(String(text).replace(',', '.')))) {
        details.push(formatText || `${field}: число без ведущих нулей`);
        return;
      }
      out[field] = value;
      return;
    }
    details.push(formatText || `${field}: должно быть числом`);
  };

  takeString('fullName', !partial, limits.MAX_FULL_NAME);
  takeString('specialty', !partial, limits.MAX_SPECIALTY);
  if ('about' in body) {
    if (typeof body.about !== 'string') details.push('about: должна быть строка');
    else if (body.about.trim().length > limits.MAX_ABOUT) details.push(`about: не длиннее ${limits.MAX_ABOUT} символов`);
    else if (!rejectUnsafe(body.about, 'about', details)) out.about = body.about.trim();
  }
  takeNumber('experienceYears', {
    required: !partial,
    min: limits.MIN_EXPERIENCE,
    max: limits.MAX_EXPERIENCE,
    integer: true,
    rangeText: `Стаж должен быть от ${limits.MIN_EXPERIENCE} до ${limits.MAX_EXPERIENCE} лет`,
    formatText: 'Стаж должен быть целым числом без ведущих нулей',
  });
  takeNumber('pricePerHour', {
    required: !partial,
    min: limits.MIN_PRICE,
    max: limits.MAX_PRICE,
    rangeText: `Стоимость часа должна быть от ${limits.MIN_PRICE} до ${limits.MAX_PRICE} BYN`,
    formatText: 'Стоимость часа должна быть числом без ведущих нулей',
  });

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

function localIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function bookingBounds() {
  const days = getValidation().BOOKING_DAYS_AHEAD;
  const start = new Date();
  const end = new Date(start.getTime());
  end.setDate(end.getDate() + days);
  return { today: localIso(start), last: localIso(end) };
}

function dateOutsideBooking(value) {
  if (!isIsoDate(value)) return true;
  const { today, last } = bookingBounds();
  return value < today || value > last;
}

async function parseConsultation(body, mode) {
  const limits = getValidation();
  const partial = mode === 'patch';
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  if ('doctorId' in body || !partial) {
    const id = store.parseId(body.doctorId);
    if (id == null || !(await store.findDoctor(id))) details.push('doctorId: существующий идентификатор врача');
    else out.doctorId = id;
  }

  if ('patientName' in body || !partial) {
    if (typeof body.patientName !== 'string' || !body.patientName.trim()) {
      details.push('patientName: обязательная непустая строка');
    } else {
      const value = body.patientName.trim();
      if (value.length > limits.MAX_PATIENT_NAME) details.push(`patientName: не длиннее ${limits.MAX_PATIENT_NAME} символов`);
      else if (!rejectUnsafe(value, 'patientName', details)) {
        if (!NAME_RE.test(value)) details.push('patientName: имя и фамилия буквами, можно отчество, дефис, точку и апостроф');
        else out.patientName = value;
      }
    }
  }

  if ('date' in body || !partial) {
    if (!isIsoDate(body.date)) details.push('date: дата в формате ГГГГ-ММ-ДД');
    else if (mode === 'create' && dateOutsideBooking(body.date)) {
      const bounds = bookingBounds();
      details.push(`date: с ${bounds.today} по ${bounds.last}`);
    } else out.date = body.date;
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
    let text = typeof body.price === 'number' && Number.isFinite(body.price)
      ? String(body.price)
      : String(body.price ?? '').trim().replace(',', '.');
    if (text.startsWith('+')) text = text.slice(1);
    const value = Number(text);
    if (!PRICE_RE.test(text) || !Number.isFinite(value) || value < limits.MIN_PRICE || value > limits.MAX_PRICE) {
      details.push(`price: число от ${limits.MIN_PRICE} до ${limits.MAX_PRICE} без ведущих нулей, до 2 знаков после точки`);
    } else {
      out.price = value;
    }
  }

  if ('status' in body || mode === 'replace') {
    if (!STATUSES.includes(body.status)) details.push('status: scheduled, completed или cancelled');
    else out.status = body.status;
  }

  if (details.length) throw httpError(400, 'Некорректные данные', details);
  return out;
}

async function parseReview(body, { partial }) {
  const limits = getValidation();
  if (!isObject(body)) {
    throw httpError(400, 'Некорректные данные', ['тело запроса должно быть JSON-объектом']);
  }
  const details = [];
  const out = {};

  if ('doctorId' in body || !partial) {
    const id = store.parseId(body.doctorId);
    if (id == null || !(await store.findDoctor(id))) details.push('doctorId: существующий идентификатор врача');
    else out.doctorId = id;
  }

  if ('author' in body || !partial) {
    if (typeof body.author !== 'string' || !body.author.trim()) details.push('author: обязательная непустая строка');
    else {
      const value = body.author.trim();
      if (value.length > limits.MAX_AUTHOR) details.push(`author: не длиннее ${limits.MAX_AUTHOR} символов`);
      else if (!rejectUnsafe(value, 'author', details)) {
        if (!NAME_RE.test(value)) details.push('author: имя и фамилия буквами, можно отчество, дефис, точку и апостроф');
        else out.author = value;
      }
    }
  }

  if ('rating' in body || !partial) {
    if (typeof body.rating !== 'number' || !Number.isInteger(body.rating)
      || body.rating < limits.MIN_RATING || body.rating > limits.MAX_RATING) {
      details.push(`rating: целое число от ${limits.MIN_RATING} до ${limits.MAX_RATING}`);
    } else {
      out.rating = body.rating;
    }
  }

  if ('comment' in body || !partial) {
    if (typeof body.comment !== 'string' || !body.comment.trim()) details.push('comment: обязательная непустая строка');
    else {
      const value = body.comment.trim();
      if (value.length > limits.MAX_COMMENT) details.push(`comment: не длиннее ${limits.MAX_COMMENT} символов`);
      else if (!rejectUnsafe(value, 'comment', details)) out.comment = value;
    }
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

function assertBookableDate(value) {
  if (dateOutsideBooking(value)) {
    const bounds = bookingBounds();
    throw httpError(400, 'Некорректные данные', [`date: с ${bounds.today} по ${bounds.last}`]);
  }
}

module.exports = {
  parseDoctor, parseConsultation, parseReview, assertSlot, assertBookableDate, httpError, requireId,
};
