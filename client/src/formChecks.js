const NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
const INTEGER_RE = /^(0|[1-9]\d*)$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:[.,]\d{1,2})?$/;
const HTML_META_RE = /[<>]/;
const URL_RE = /https?:\/\/|www\./i;
const NAME_CHARS = /[A-Za-zА-Яа-яЁёІіЎў'’.\-\s]/;
const SPECIALTY_CHARS = /[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]/;

const DEFAULT_LIMITS = {
  MAX_FULL_NAME: 120,
  MAX_SPECIALTY: 80,
  MAX_ABOUT: 2000,
  MIN_EXPERIENCE: 0,
  MAX_EXPERIENCE: 70,
  MIN_PRICE: 0,
  MAX_PRICE: 10000,
  MAX_PATIENT_NAME: 120,
  MAX_AUTHOR: 80,
  MAX_COMMENT: 2000,
  MIN_RATING: 1,
  MAX_RATING: 5,
  BOOKING_DAYS_AHEAD: 365,
  MAX_APPOINTMENTS: 3,
};

export function limitsOr(value) {
  return { ...DEFAULT_LIMITS, ...(value || {}) };
}

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function letterCount(value) {
  return (value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g) || []).length;
}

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
  if (kind === 'fullName' || kind === 'author' || kind === 'patientName') next = keepChars(next, NAME_CHARS);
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

function iso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function localToday() {
  return iso(new Date());
}

export function lastBookableDay(days) {
  const date = new Date();
  date.setDate(date.getDate() + Number(days || 365));
  return iso(date);
}

function personIssues(value, max, emptyKey, maxKey, badKey, shapeKey) {
  const text = collapseSpaces(value);
  if (!text) return [{ key: emptyKey }];
  if (text.length > max) return [{ key: maxKey, vars: { max } }];
  if (HTML_META_RE.test(text) || URL_RE.test(text)) return [{ key: badKey }];
  if (letterCount(text) < 3 || !NAME_RE.test(text)) return [{ key: shapeKey }];
  return [];
}

export function validateDoctor(form, limits) {
  const issues = [];
  issues.push(...personIssues(form.fullName, limits.MAX_FULL_NAME, 'needName', 'nameMax', 'nameBad', 'nameShape'));
  const specialty = collapseSpaces(form.specialty);
  if (!specialty) issues.push({ key: 'needSpecialty' });
  else if (specialty.length > limits.MAX_SPECIALTY) issues.push({ key: 'specialtyMax', vars: { max: limits.MAX_SPECIALTY } });
  else if (HTML_META_RE.test(specialty) || URL_RE.test(specialty)) issues.push({ key: 'specialtyBad' });
  else if (specialty.length < 2 || !SPECIALTY_RE.test(specialty)) issues.push({ key: 'specialtyShape' });

  const experience = String(form.experienceYears || '').trim();
  if (!experience) issues.push({ key: 'needExperience' });
  else if (!INTEGER_RE.test(experience)) issues.push({ key: 'experienceFormat' });
  else {
    const years = Number(experience);
    if (years < limits.MIN_EXPERIENCE || years > limits.MAX_EXPERIENCE) {
      issues.push({ key: 'experienceRange', vars: { min: limits.MIN_EXPERIENCE, max: limits.MAX_EXPERIENCE } });
    }
  }

  const price = String(form.pricePerHour || '').trim().replace(',', '.');
  if (!price) issues.push({ key: 'needPrice' });
  else if (!PRICE_RE.test(price)) issues.push({ key: 'priceFormat' });
  else {
    const amount = Number(price);
    if (amount < limits.MIN_PRICE || amount > limits.MAX_PRICE) {
      issues.push({ key: 'priceRange', vars: { min: limits.MIN_PRICE, max: limits.MAX_PRICE } });
    }
  }

  const about = String(form.about || '').trim();
  if (HTML_META_RE.test(about) || URL_RE.test(about)) issues.push({ key: 'aboutBad' });
  if (about.length > limits.MAX_ABOUT) issues.push({ key: 'aboutMax', vars: { max: limits.MAX_ABOUT } });
  return issues;
}

export function validateReview(form, limits) {
  const issues = personIssues(form.author, limits.MAX_AUTHOR, 'needAuthor', 'authorMax', 'authorBad', 'authorShape');
  const rating = String(form.rating || '').trim();
  if (!rating) issues.push({ key: 'needRating' });
  else if (!INTEGER_RE.test(rating)) issues.push({ key: 'ratingFormat' });
  else {
    const value = Number(rating);
    if (value < limits.MIN_RATING || value > limits.MAX_RATING) {
      issues.push({ key: 'ratingRange', vars: { min: limits.MIN_RATING, max: limits.MAX_RATING } });
    }
  }
  const comment = String(form.comment || '').trim();
  if (!comment) issues.push({ key: 'needComment' });
  else if (comment.length > limits.MAX_COMMENT) issues.push({ key: 'commentMax', vars: { max: limits.MAX_COMMENT } });
  else if (HTML_META_RE.test(comment) || URL_RE.test(comment)) issues.push({ key: 'commentBad' });
  return issues;
}

export function validateConsultation(form, limits, options = {}) {
  const issues = personIssues(
    form.patientName,
    limits.MAX_PATIENT_NAME,
    'needPatient',
    'patientMax',
    'patientBad',
    'patientShape',
  );
  const today = localToday();
  const last = lastBookableDay(limits.BOOKING_DAYS_AHEAD);
  const keep = options.keepSlot
    && form.date === options.originalDate
    && form.startTime === options.originalStart;
  if (!form.date) issues.push({ key: 'needDate' });
  else if (!keep && (form.date < today || form.date > last)) issues.push({ key: 'dateWindow', vars: { from: today, to: last } });
  if (!form.startTime) issues.push({ key: 'needStart' });
  if (!form.endTime) issues.push({ key: 'needEnd' });
  if (form.startTime && form.endTime && form.startTime >= form.endTime) issues.push({ key: 'timeOrder' });
  if (form.format !== 'chat' && form.format !== 'video') issues.push({ key: 'needFormat' });
  const price = String(form.price || '').trim().replace(',', '.');
  if (!price) issues.push({ key: 'needPrice' });
  else if (!PRICE_RE.test(price)) issues.push({ key: 'priceFormat' });
  else {
    const amount = Number(price);
    if (amount < limits.MIN_PRICE || amount > limits.MAX_PRICE) {
      issues.push({ key: 'priceRange', vars: { min: limits.MIN_PRICE, max: limits.MAX_PRICE } });
    }
  }
  return issues;
}

export function issueText(t, issues) {
  return issues.map((issue) => {
    let line = t[issue.key] || issue.key;
    if (issue.vars) {
      Object.entries(issue.vars).forEach(([name, value]) => {
        line = line.replace(`{${name}}`, String(value));
      });
    }
    return line;
  });
}

export function explainError(t, err) {
  if (err && err.code === 'STALE_REVISION') return t.stale;
  if (err && err.code === 'SLOT_CONFLICT') return t.slotBusy;
  if (err && err.code === 'APPOINTMENT_LIMIT') {
    return t.appointLimit.replace('{max}', String((err.details && err.details.max) || 3));
  }
  if (err && err.status === 409) return t.conflict;
  if (err && err.status === 401) return t.needAuthShort;
  if (err && err.status === 403) return t.adminOnlyPage;
  if (err && err.status === 404) return t.notFound;
  if (err && err.status === 400) return t.badData;
  if (err && err.status === 429) return t.tooMany;
  return t.serverError;
}

export function codeLabel(t, status) {
  return t.codeN.replace('{n}', String(status || 500));
}

export { collapseSpaces };
