const NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const INTEGER_RE = /^(0|[1-9]\d*)$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:[.,]\d{1,2})?$/;
const HTML_META_RE = /[<>]/;
const URL_RE = /https?:\/\/|www\./i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const NAME_CHARS = /[A-Za-zА-Яа-яЁёІіЎў'’.\-\s]/;
const SPECIALTY_CHARS = /[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]/;

function keepChars(value, test) {
  return String(value || '').split('').filter((ch) => test.test(ch)).join('');
}

function sanitizePrice(value) {
  let next = '';
  let sep = '';
  String(value || '').split('').forEach((ch) => {
    if (/\d/.test(ch)) {
      if (!sep && next === '0' && ch === '0') return;
      next += ch;
      return;
    }
    if ((ch === '.' || ch === ',') && !sep) {
      sep = ch;
      next += ch;
    }
  });
  if (sep) {
    const parts = next.split(sep);
    next = `${parts[0]}${sep}${String(parts[1] || '').slice(0, 2)}`;
  }
  return next;
}

export function sanitizeInput(kind, value, maxLength) {
  let next = String(value ?? '');
  if (kind === 'fullName') next = keepChars(next, NAME_CHARS);
  else if (kind === 'specialty') next = keepChars(next, SPECIALTY_CHARS);
  else if (kind === 'digits') next = next.replace(/\D/g, '');
  else if (kind === 'price') next = sanitizePrice(next);
  else if (kind === 'about') next = next.replace(/[<>]/g, '');
  else if (kind === 'comment') next = next.replace(/[<>]/g, '').replace(/[\u0000-\u001F\u007F]/g, ' ');
  else if (kind === 'clock') next = next.slice(0, 5);
  else if (kind === 'date') next = next.slice(0, 10);
  if (maxLength) next = next.slice(0, maxLength);
  return next;
}

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function letterCount(value) {
  return (value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g) || []).length;
}

function numericValue(text) {
  return Number(String(text).replace(',', '.'));
}

function stripLeadingPlus(text) {
  return text.startsWith('+') ? text.slice(1) : text;
}

function isSignedZero(text) {
  const value = numericValue(stripLeadingPlus(text));
  return text !== '' && Number.isFinite(value) && value === 0;
}

function fractionDigits(text) {
  const normalized = String(text).replace(',', '.');
  const dot = normalized.indexOf('.');
  if (dot < 0) return 0;
  return normalized.slice(dot + 1).replace(/[^\d]/g, '').length;
}

function checkPersonName(value, label, empty, max) {
  if (!value) return empty;
  if (value.length > max) return `${label} не длиннее ${max} символов`;
  if (HTML_META_RE.test(value)) return `Поле «${label}» не должно содержать символы < и >`;
  if (URL_RE.test(value)) return `Поле «${label}» не должно содержать ссылку`;
  if (letterCount(value) < 3) return `${label} должно содержать имя и фамилию буквами`;
  if (!NAME_RE.test(value)) {
    return `${label}: имя и фамилия буквами, можно отчество, дефис, точку и апостроф. Цифры не допускаются`;
  }
  return null;
}

function checkPrice(raw, label, min, max) {
  let text = stripLeadingPlus(String(raw || '').trim());
  if (!text) return `Укажите ${label.toLowerCase()}`;
  if (text.includes(',') && text.includes('.')) return `${label} должна быть числом без ведущих нулей`;
  if (isSignedZero(text)) text = '0';
  const amount = numericValue(text);
  if (!Number.isFinite(amount)) return `${label} должна быть числом без ведущих нулей`;
  if (amount < min || amount > max) return `${label} должна быть от ${min} до ${max} BYN`;
  if (fractionDigits(text) > 2 || !PRICE_RE.test(text)) return `${label} должна быть числом без ведущих нулей`;
  return null;
}

export function validateReview(form, limits) {
  const errors = [];
  const author = collapseSpaces(form.author);
  let rating = stripLeadingPlus(String(form.rating || '').trim());
  const comment = String(form.comment || '').trim();
  const authorError = checkPersonName(author, 'Автор', 'Укажите автора отзыва', limits.MAX_AUTHOR);
  if (authorError) errors.push(authorError);
  if (!rating) errors.push('Укажите рейтинг');
  else {
    if (isSignedZero(rating)) rating = '0';
    const stars = numericValue(rating);
    if (!Number.isFinite(stars)) errors.push('Рейтинг должен быть целым числом без ведущих нулей');
    else if (stars < limits.MIN_RATING || stars > limits.MAX_RATING) {
      errors.push(`Рейтинг должен быть от ${limits.MIN_RATING} до ${limits.MAX_RATING}`);
    } else if (!INTEGER_RE.test(rating)) errors.push('Рейтинг должен быть целым числом без ведущих нулей');
  }
  if (!comment) errors.push('Укажите комментарий');
  else if (comment.length > limits.MAX_COMMENT) errors.push(`Комментарий не длиннее ${limits.MAX_COMMENT} символов`);
  else if (/[\u0000-\u001F\u007F]/.test(comment)) errors.push('Поле «комментарий» содержит служебные символы');
  else if (HTML_META_RE.test(comment)) errors.push('Поле «комментарий» не должно содержать символы < и >');
  else if (URL_RE.test(comment)) errors.push('Поле «комментарий» не должно содержать ссылку');
  return errors;
}

function minutesOf(value) {
  if (!TIME_RE.test(value)) return null;
  const [hours, minutes] = value.split(':');
  return Number(hours) * 60 + Number(minutes);
}

function realDate(value) {
  if (!DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function lastBookableDay(daysAhead) {
  const now = new Date();
  now.setDate(now.getDate() + Number(daysAhead || 0));
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function validateConsultation(form, limits, busy, options = {}) {
  const errors = [];
  const patient = collapseSpaces(form.patientName);
  const date = String(form.date || '').trim();
  const start = String(form.startTime || '').trim();
  const end = String(form.endTime || '').trim();
  const format = String(form.format || '').trim();
  const status = String(form.status || 'scheduled').trim();
  const nameError = checkPersonName(patient, 'Имя пациента', 'Укажите имя пациента', limits.MAX_PATIENT_NAME);
  if (nameError) errors.push(nameError);

  let dateOk = false;
  if (!date) errors.push('Укажите дату консультации');
  else if (!DATE_RE.test(date)) errors.push('Дата должна быть в формате ГГГГ-ММ-ДД');
  else if (!realDate(date)) errors.push('Дата должна быть существующим календарным днём');
  else dateOk = true;

  let startMin = null;
  let endMin = null;
  if (!start) errors.push('Укажите время начала');
  else if ((startMin = minutesOf(start)) == null) errors.push('Время начала должно быть в формате ЧЧ:ММ');
  if (!end) errors.push('Укажите время окончания');
  else if ((endMin = minutesOf(end)) == null) errors.push('Время окончания должно быть в формате ЧЧ:ММ');

  if (!format) errors.push('Укажите формат');
  else if (format !== 'chat' && format !== 'video') errors.push('Формат: chat или video');
  if (options.editing && status !== 'scheduled' && status !== 'completed' && status !== 'cancelled') {
    errors.push('Укажите статус');
  }

  const priceError = checkPrice(form.price, 'Стоимость консультации', limits.MIN_PRICE, limits.MAX_PRICE);
  if (priceError) errors.push(priceError);
  if (startMin != null && endMin != null && startMin >= endMin) {
    errors.push('Время окончания должно быть позже времени начала');
  }

  const keepSlot = options.editing && date === options.originalDate && start === options.originalStart;
  const today = localToday();
  const horizon = lastBookableDay(limits.BOOKING_DAYS_AHEAD);
  if (dateOk && status === 'scheduled' && !keepSlot) {
    if (date < today) errors.push('Дата консультации не может быть раньше сегодняшнего дня');
    else if (horizon && date > horizon) {
      errors.push(`Записаться можно не дальше чем на ${limits.BOOKING_DAYS_AHEAD} дней вперёд`);
    } else if (date === today && startMin != null) {
      const now = new Date();
      if (startMin <= now.getHours() * 60 + now.getMinutes()) {
        errors.push('Время начала на сегодня уже прошло. Выберите более позднее время или другой день');
      }
    }
  }

  if (!errors.length && status !== 'cancelled') {
    const clash = (busy || []).some((slot) => {
      const slotStart = minutesOf(String(slot.startTime || ''));
      const slotEnd = minutesOf(String(slot.endTime || ''));
      return slot.date === date && slotStart != null && slotEnd != null && startMin < slotEnd && slotStart < endMin;
    });
    if (clash) errors.push('У этого врача уже есть консультация на эту дату в указанный интервал');
  }
  return errors;
}

export function yearsWord(count) {
  const last = Math.abs(Number(count)) % 100;
  if (last >= 11 && last <= 14) return 'лет';
  if (last % 10 === 1) return 'год';
  if (last % 10 >= 2 && last % 10 <= 4) return 'года';
  return 'лет';
}

export { collapseSpaces };
