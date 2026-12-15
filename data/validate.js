/**
 * Проверки ввода для карточки врача, консультации и отзыва.
 * Клиентские подсказки можно обойти — окончательное решение всегда здесь.
 * Цифровые лимиты читаются из config/validation.txt.
 */

const { getValidation } = require('../config/loadValidation');

const ALLOWED_FIELDS = Object.freeze([
  'fullName',
  'specialty',
  'experienceYears',
  'pricePerHour',
  'about',
]);

const DOCTOR_KEYS = ALLOWED_FIELDS;
const CONSULTATION_KEYS = Object.freeze([
  'doctorId', 'patientName', 'date', 'startTime', 'endTime', 'format', 'price', 'status',
]);
const REVIEW_KEYS = Object.freeze(['doctorId', 'author', 'rating', 'comment']);
const FORMATS = Object.freeze(['chat', 'video']);
const STATUSES = Object.freeze(['scheduled', 'completed', 'cancelled']);

const FULL_NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
const INTEGER_RE = /^(0|[1-9]\d*)$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:\.\d{1,2})?$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
const HTML_META_RE = /[<>]/;
const URL_RE = /https?:\/\/|www\./i;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function collapseSpaces(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function letterCount(value) {
  const matches = value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g);
  return matches ? matches.length : 0;
}

function rejectFieldShape(raw, label) {
  if (raw === undefined || raw === null) return null;
  if (Array.isArray(raw)) return `Поле «${label}» отправлено несколько раз`;
  if (typeof raw === 'object') return `Поле «${label}» имеет некорректный формат`;
  if (typeof raw === 'boolean') return `Поле «${label}» не должно быть логическим значением`;
  if (typeof raw !== 'string' && typeof raw !== 'number') {
    return `Поле «${label}» имеет некорректный тип`;
  }
  return null;
}

function asText(raw) {
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  if (typeof raw === 'string') return raw;
  return '';
}

function checkTextSafety(value, label) {
  if (CONTROL_CHARS_RE.test(value)) {
    return `Поле «${label}» содержит служебные символы`;
  }
  if (HTML_META_RE.test(value)) {
    return `Поле «${label}» не должно содержать символы < и >`;
  }
  if (URL_RE.test(value)) {
    return `Поле «${label}» не должно содержать ссылку`;
  }
  return null;
}

function unknownKeys(input, allowed) {
  return Object.keys(input).filter((key) => !allowed.includes(key));
}

function parseDoctorId(raw) {
  const { MAX_ID } = getValidation();
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= MAX_ID) {
    return raw;
  }
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!/^[1-9]\d{0,8}$/.test(value)) return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_ID) return null;
  return id;
}

function capitalize(label) {
  return `${label[0].toUpperCase()}${label.slice(1)}`;
}

function stripLeadingPlus(text) {
  return text.startsWith('+') ? text.slice(1) : text;
}

function numericValue(text) {
  return Number(String(text).replace(',', '.'));
}

function isSignedZero(text) {
  const normalized = stripLeadingPlus(String(text || '').trim());
  return /^-?0(?:[.,]0+)?$/.test(normalized);
}

function fractionDigits(text) {
  const dot = String(text).replace(',', '.').indexOf('.');
  if (dot < 0) return 0;
  return String(text).replace(',', '.').slice(dot + 1).replace(/[^\d]/g, '').length;
}

function parseWholeNumber(raw, label, min, max) {
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  if (raw === undefined || raw === null || raw === '') {
    return { error: `Укажите ${label}` };
  }
  let text = stripLeadingPlus(asText(raw).trim());
  if (isSignedZero(text)) text = '0';
  const rangeError = `${capitalize(label)} должен быть от ${min} до ${max}`;
  const formatError = `${capitalize(label)} должен быть целым числом без ведущих нулей`;
  const numeric = numericValue(text);
  if (Number.isFinite(numeric)) {
    if (numeric < min || numeric > max) return { error: rangeError };
    if (!Number.isInteger(numeric) || !Number.isSafeInteger(numeric) || !INTEGER_RE.test(text)) {
      return { error: formatError };
    }
    return { value: numeric };
  }
  return { error: formatError };
}

function parsePrice(raw, label = 'стоимость часа') {
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  if (raw === undefined || raw === null || raw === '') {
    return { error: `Укажите ${label}` };
  }
  let text = stripLeadingPlus(asText(raw).trim());
  const { MIN_PRICE, MAX_PRICE } = getValidation();
  const rangeError = `${capitalize(label)} должна быть от ${MIN_PRICE} до ${MAX_PRICE} BYN`;
  const formatError = `${capitalize(label)} должна быть числом без ведущих нулей`;
  if (text.includes(',') && text.includes('.')) return { error: formatError };
  if (isSignedZero(text)) return { value: 0 };
  const normalized = text.includes(',') ? text.replace(',', '.') : text;
  const value = Number(normalized);
  if (Number.isFinite(value)) {
    if (value < MIN_PRICE || value > MAX_PRICE) return { error: rangeError };
    if (fractionDigits(normalized) > 2 || !PRICE_RE.test(normalized)) return { error: formatError };
    return { value };
  }
  return { error: formatError };
}

function parsePersonName(raw, options = {}) {
  const label = options.label || 'ФИО';
  const empty = options.empty || 'Укажите ФИО';
  const max = options.max || getValidation().MAX_FULL_NAME;
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = collapseSpaces(asText(raw));
  if (!value) return { error: empty };
  if (value.length > max) {
    return { error: `${label} не длиннее ${max} символов` };
  }
  const safetyError = checkTextSafety(value, label);
  if (safetyError) return { error: safetyError };
  if (letterCount(value) < 3) {
    return { error: `${label} должно содержать имя и фамилию буквами` };
  }
  if (!FULL_NAME_RE.test(value)) {
    return { error: `${label}: имя и фамилия буквами, можно отчество, дефис, точку и апостроф. Цифры не допускаются` };
  }
  return { value };
}

function parseFullName(raw) {
  return parsePersonName(raw, {
    label: 'ФИО',
    empty: 'Укажите ФИО врача',
    max: getValidation().MAX_FULL_NAME,
  });
}

function parseSpecialty(raw) {
  const label = 'специализация';
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = collapseSpaces(asText(raw));
  if (!value) return { error: 'Укажите специализацию' };
  if (value.length < 2) return { error: 'Специализация слишком короткая' };
  const { MAX_SPECIALTY } = getValidation();
  if (value.length > MAX_SPECIALTY) {
    return { error: `Специализация не длиннее ${MAX_SPECIALTY} символов` };
  }
  const safetyError = checkTextSafety(value, label);
  if (safetyError) return { error: safetyError };
  if (letterCount(value) < 2) {
    return { error: 'Специализация должна содержать буквы' };
  }
  if (!SPECIALTY_RE.test(value)) {
    return { error: 'Специализация: буквы, цифры, пробел и дефис' };
  }
  return { value };
}

function parseAbout(raw, options = {}) {
  const label = options.label || 'описание';
  const required = Boolean(options.required);
  const max = options.max || getValidation().MAX_ABOUT;
  if (raw === undefined || raw === null || raw === '') {
    if (required) return { error: `Укажите ${label}` };
    return { value: '' };
  }
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = asText(raw).trim();
  if (!value) {
    if (required) return { error: `Укажите ${label}` };
    return { value: '' };
  }
  if (value.length > max) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} не длиннее ${max} символов` };
  }
  const safetyError = checkTextSafety(value, label);
  if (safetyError) return { error: safetyError };
  return { value };
}

function parseIsoDate(raw) {
  const label = 'дата';
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = asText(raw).trim();
  if (!value) return { error: 'Укажите дату консультации' };
  if (!DATE_RE.test(value)) return { error: 'Дата должна быть в формате ГГГГ-ММ-ДД' };
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    return { error: 'Дата должна быть существующим календарным днём' };
  }
  return { value };
}

function parseClock(raw, label) {
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = asText(raw).trim();
  if (!value) return { error: `Укажите ${label}` };
  if (!TIME_RE.test(value)) return { error: `${label[0].toUpperCase()}${label.slice(1)} должно быть в формате ЧЧ:ММ` };
  return { value };
}

function toMinutes(value) {
  const match = TIME_RE.exec(value || '');
  if (!match) return null;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function parseEnum(raw, label, allowed) {
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = asText(raw).trim();
  if (!value) return { error: `Укажите ${label}` };
  if (!allowed.includes(value)) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)}: ${allowed.join(' или ')}` };
  }
  return { value };
}

function formSnapshot(input) {
  const source = isPlainObject(input) ? input : {};
  const form = {};
  for (const key of ALLOWED_FIELDS) {
    const raw = source[key];
    form[key] = typeof raw === 'string' || (typeof raw === 'number' && Number.isFinite(raw))
      ? String(raw)
      : '';
  }
  return form;
}

function collect(parsed) {
  const errors = [];
  const fieldErrors = {};
  const values = {};
  for (const [field, result] of Object.entries(parsed)) {
    if (result.error) {
      errors.push(result.error);
      fieldErrors[field] = result.error;
    } else if (result.value !== undefined) {
      values[field] = result.value;
    }
  }
  return { errors, fieldErrors, values };
}

function validateDoctorInput(input) {
  const fieldErrors = {};
  if (!isPlainObject(input)) {
    return {
      ok: false,
      errors: ['Тело запроса должно быть объектом с полями формы'],
      fieldErrors,
      values: formSnapshot({}),
    };
  }
  const extra = unknownKeys(input, DOCTOR_KEYS);
  const limits = getValidation();
  const parsed = {
    fullName: parseFullName(input.fullName),
    specialty: parseSpecialty(input.specialty),
    experienceYears: parseWholeNumber(
      input.experienceYears,
      'стаж',
      limits.MIN_EXPERIENCE,
      limits.MAX_EXPERIENCE,
    ),
    pricePerHour: parsePrice(input.pricePerHour),
    about: parseAbout(input.about),
  };
  const collected = collect(parsed);
  if (extra.length) {
    collected.errors.push(`Неизвестные поля: ${extra.join(', ')}`);
  }
  return {
    ok: collected.errors.length === 0,
    errors: collected.errors,
    fieldErrors: collected.fieldErrors,
    values: { ...formSnapshot(input), ...collected.values },
  };
}

function parseDoctorFields(input, { partial }) {
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['тело запроса должно быть JSON-объектом'], values: {} };
  }
  const extra = unknownKeys(input, DOCTOR_KEYS);
  const limits = getValidation();
  const parsed = {};
  if ('fullName' in input || !partial) parsed.fullName = parseFullName(input.fullName);
  if ('specialty' in input || !partial) parsed.specialty = parseSpecialty(input.specialty);
  if ('experienceYears' in input || !partial) {
    parsed.experienceYears = parseWholeNumber(
      input.experienceYears,
      'стаж',
      limits.MIN_EXPERIENCE,
      limits.MAX_EXPERIENCE,
    );
  }
  if ('pricePerHour' in input || !partial) parsed.pricePerHour = parsePrice(input.pricePerHour);
  if ('about' in input || !partial) parsed.about = parseAbout(input.about);
  const collected = collect(parsed);
  extra.forEach((key) => collected.errors.push(`${key}: поле не допускается`));
  return {
    ok: collected.errors.length === 0,
    errors: collected.errors,
    values: collected.values,
  };
}

function parseConsultationFields(input, mode) {
  const partial = mode === 'patch';
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['тело запроса должно быть JSON-объектом'], values: {} };
  }
  const extra = unknownKeys(input, CONSULTATION_KEYS);
  const limits = getValidation();
  const parsed = {};

  if ('doctorId' in input || !partial) {
    const id = parseDoctorId(input.doctorId);
    parsed.doctorId = id == null
      ? { error: 'doctorId: целое положительное число без ведущих нулей существующего врача' }
      : { value: id };
  }
  if ('patientName' in input || !partial) {
    parsed.patientName = parsePersonName(input.patientName, {
      label: 'Имя пациента',
      empty: 'Укажите имя пациента',
      max: limits.MAX_PATIENT_NAME,
    });
  }
  if ('date' in input || !partial) parsed.date = parseIsoDate(input.date);
  if ('startTime' in input || !partial) parsed.startTime = parseClock(input.startTime, 'время начала');
  if ('endTime' in input || !partial) parsed.endTime = parseClock(input.endTime, 'время окончания');
  if ('format' in input || !partial) parsed.format = parseEnum(input.format, 'формат', FORMATS);
  if ('price' in input || !partial) parsed.price = parsePrice(input.price, 'стоимость консультации');
  if ('status' in input || mode === 'replace') {
    parsed.status = parseEnum(input.status, 'статус', STATUSES);
  }

  const collected = collect(parsed);
  extra.forEach((key) => collected.errors.push(`${key}: поле не допускается`));

  const start = collected.values.startTime || input.startTime;
  const end = collected.values.endTime || input.endTime;
  if (collected.values.startTime || collected.values.endTime) {
    const startMin = toMinutes(asText(start).trim());
    const endMin = toMinutes(asText(end).trim());
    if (startMin != null && endMin != null && startMin >= endMin) {
      collected.errors.push('Время окончания должно быть позже времени начала');
    }
  }

  return {
    ok: collected.errors.length === 0,
    errors: collected.errors,
    values: collected.values,
  };
}

function parseReviewFields(input, { partial }) {
  if (!isPlainObject(input)) {
    return { ok: false, errors: ['тело запроса должно быть JSON-объектом'], values: {} };
  }
  const extra = unknownKeys(input, REVIEW_KEYS);
  const limits = getValidation();
  const parsed = {};
  if ('doctorId' in input || !partial) {
    const id = parseDoctorId(input.doctorId);
    parsed.doctorId = id == null
      ? { error: 'doctorId: целое положительное число без ведущих нулей существующего врача' }
      : { value: id };
  }
  if ('author' in input || !partial) {
    parsed.author = parsePersonName(input.author, {
      label: 'Автор',
      empty: 'Укажите автора отзыва',
      max: limits.MAX_AUTHOR,
    });
  }
  if ('rating' in input || !partial) {
    parsed.rating = parseWholeNumber(input.rating, 'рейтинг', limits.MIN_RATING, limits.MAX_RATING);
  }
  if ('comment' in input || !partial) {
    parsed.comment = parseAbout(input.comment, {
      label: 'комментарий',
      required: true,
      max: limits.MAX_COMMENT,
    });
  }
  const collected = collect(parsed);
  extra.forEach((key) => collected.errors.push(`${key}: поле не допускается`));
  return {
    ok: collected.errors.length === 0,
    errors: collected.errors,
    values: collected.values,
  };
}

module.exports = {
  getValidation,
  ALLOWED_FIELDS,
  FORMATS,
  STATUSES,
  parseDoctorId,
  formSnapshot,
  validateDoctorInput,
  parseDoctorFields,
  parseConsultationFields,
  parseReviewFields,
  toMinutes,
  isPlainObject,
};
