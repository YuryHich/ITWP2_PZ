/**
 * Проверки ввода для карточки врача.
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

const FULL_NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
const INTEGER_RE = /^(0|[1-9]\d*)$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:\.\d{1,2})?$/;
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

function parseWholeNumber(raw, label, min, max) {
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  if (raw === undefined || raw === null || raw === '') {
    return { error: `Укажите ${label}` };
  }
  const text = asText(raw).trim();
  if (/^-/.test(text)) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} не может быть отрицательным` };
  }
  if (!INTEGER_RE.test(text)) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} должен быть целым числом без ведущих нулей` };
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value)) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} слишком большой` };
  }
  if (value < min || value > max) {
    return { error: `${label[0].toUpperCase()}${label.slice(1)} должен быть от ${min} до ${max}` };
  }
  return { value };
}

function parsePrice(raw) {
  const label = 'стоимость часа';
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  if (raw === undefined || raw === null || raw === '') {
    return { error: 'Укажите стоимость часа' };
  }
  const text = asText(raw).trim();
  if (text.includes(',') && text.includes('.')) {
    return { error: 'Стоимость часа укажите одним числом, без разделителя тысяч' };
  }
  const normalized = text.includes(',') ? text.replace(',', '.') : text;
  if (!PRICE_RE.test(normalized)) {
    return { error: 'Стоимость часа должна быть числом без ведущих нулей, не больше двух знаков в копейках' };
  }
  const value = Number(normalized);
  if (!Number.isFinite(value)) {
    return { error: 'Стоимость часа должна быть обычным числом' };
  }
  const { MIN_PRICE, MAX_PRICE } = getValidation();
  if (value < MIN_PRICE || value > MAX_PRICE) {
    return { error: `Стоимость часа должна быть от ${MIN_PRICE} до ${MAX_PRICE} BYN` };
  }
  return { value };
}

function parseFullName(raw) {
  const label = 'ФИО';
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = collapseSpaces(asText(raw));
  if (!value) return { error: 'Укажите ФИО врача' };
  const { MAX_FULL_NAME } = getValidation();
  if (value.length > MAX_FULL_NAME) {
    return { error: `ФИО не длиннее ${MAX_FULL_NAME} символов` };
  }
  const safetyError = checkTextSafety(value, label);
  if (safetyError) return { error: safetyError };
  if (letterCount(value) < 3) {
    return { error: 'ФИО должно содержать имя и фамилию буквами' };
  }
  if (!FULL_NAME_RE.test(value)) {
    return { error: 'ФИО: имя и фамилия буквами, можно отчество, дефис, точку и апостроф. Цифры не допускаются' };
  }
  return { value };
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

function parseAbout(raw) {
  const label = 'описание';
  if (raw === undefined || raw === null || raw === '') return { value: '' };
  const shapeError = rejectFieldShape(raw, label);
  if (shapeError) return { error: shapeError };
  const value = asText(raw).trim();
  if (!value) return { value: '' };
  const { MAX_ABOUT } = getValidation();
  if (value.length > MAX_ABOUT) {
    return { error: `Описание не длиннее ${MAX_ABOUT} символов` };
  }
  const safetyError = checkTextSafety(value, label);
  if (safetyError) return { error: safetyError };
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

function validateDoctorInput(input) {
  const errors = [];
  const fieldErrors = {};
  const values = {};

  if (!isPlainObject(input)) {
    return {
      ok: false,
      errors: ['Тело запроса должно быть объектом с полями формы'],
      fieldErrors,
      values: formSnapshot({}),
    };
  }

  const fullName = parseFullName(input.fullName);
  const specialty = parseSpecialty(input.specialty);
  const limits = getValidation();
  const experienceYears = parseWholeNumber(
    input.experienceYears,
    'стаж',
    limits.MIN_EXPERIENCE,
    limits.MAX_EXPERIENCE,
  );
  const pricePerHour = parsePrice(input.pricePerHour);
  const about = parseAbout(input.about);

  const parsed = {
    fullName,
    specialty,
    experienceYears,
    pricePerHour,
    about,
  };

  for (const [field, result] of Object.entries(parsed)) {
    if (result.error) {
      errors.push(result.error);
      fieldErrors[field] = result.error;
    } else {
      values[field] = result.value;
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    fieldErrors,
    values: {
      ...formSnapshot(input),
      ...values,
    },
  };
}

module.exports = {
  getValidation,
  ALLOWED_FIELDS,
  parseDoctorId,
  formSnapshot,
  validateDoctorInput,
  isPlainObject,
};
