const fs = require('fs');
const path = require('path');
const { writeError } = require('../lib/fileLog');

const FILE = path.join(__dirname, 'validation.txt');

const DEFAULTS = Object.freeze({
  MAX_DOCTORS: 80,
  MAX_CONSULTATIONS: 200,
  MAX_REVIEWS: 400,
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
  PAGE_MAX: 10000,
  LIMIT_MAX: 50,
  QUERY_Q_MAX: 80,
  MIN_HOURS: 1,
  MAX_HOURS: 8,
  MAX_APPOINTMENTS: 3,
  BODY_LIMIT_KB: 32,
  PARAMETER_LIMIT: 32,
  FIELD_SLICE_MAX: 20000,
  RATE_LIMIT_WINDOW_MS: 20000,
  RATE_LIMIT_MAX: 40,
  COOKIE_MAX: 4096,
  LOG_URL_MAX: 300,
  SHORT_URL_MAX: 180,
  MAX_ID: 999999999,
  BOOKING_DAYS_AHEAD: 365,
});

function parseFile(raw) {
  const values = { ...DEFAULTS };
  for (const line of String(raw).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const text = trimmed.slice(eq + 1).trim();
    if (!(key in DEFAULTS)) continue;
    const num = Number(text);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
      writeError(`[config] ключ ${key} пропущен: «${text}»`);
      continue;
    }
    values[key] = num;
  }
  return values;
}

function getValidation() {
  try {
    return parseFile(fs.readFileSync(FILE, 'utf8'));
  } catch (err) {
    writeError('[config] не удалось прочитать validation.txt.');
    return { ...DEFAULTS };
  }
}

module.exports = { getValidation, DEFAULTS, FILE };
