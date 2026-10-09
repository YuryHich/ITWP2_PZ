/**
 * Читает config/validation.txt при каждом вызове.
 * Администратор меняет цифры в файле — без правки JS.
 * Неизвестные ключи и битые значения игнорируются, подставляются дефолты.
 */

const fs = require('fs');
const path = require('path');
const { writeError } = require('../lib/fileLog');

const FILE = path.join(__dirname, 'validation.txt');

const DEFAULTS = Object.freeze({
  MAX_DOCTORS: 80,
  MAX_FULL_NAME: 120,
  MAX_SPECIALTY: 80,
  MAX_ABOUT: 2000,
  MIN_EXPERIENCE: 0,
  MAX_EXPERIENCE: 70,
  MIN_PRICE: 0,
  MAX_PRICE: 10000,
  BODY_LIMIT_KB: 32,
  PARAMETER_LIMIT: 32,
  FIELD_SLICE_MAX: 20000,
  RATE_LIMIT_WINDOW_MS: 20000,
  RATE_LIMIT_MAX: 25,
  COOKIE_MAX: 4096,
  LOG_URL_MAX: 300,
  SHORT_URL_MAX: 180,
  MAX_ID: 999999999,
});

function parseFile(raw) {
  const values = { ...DEFAULTS };
  const lines = String(raw).split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const text = trimmed.slice(eq + 1).trim();
    if (!(key in DEFAULTS)) continue;
    const num = Number(text);
    if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
      writeError(`[config] ключ ${key} пропущен: ожидалось целое число ≥ 0, получено «${text}»`);
      continue;
    }
    values[key] = num;
  }
  return values;
}

function getValidation() {
  try {
    const raw = fs.readFileSync(FILE, 'utf8');
    return parseFile(raw);
  } catch (err) {
    writeError(`[config] не удалось прочитать validation.txt: ${err.message}`);
    return { ...DEFAULTS };
  }
}

module.exports = { getValidation, DEFAULTS, FILE };
