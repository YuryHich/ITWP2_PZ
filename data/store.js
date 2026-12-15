const fs = require('fs');
const path = require('path');
const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');
const { writeError } = require('../lib/fileLog');
const {
  validateDoctorInput,
  parseConsultationFields,
  parseReviewFields,
  isPlainObject,
  toMinutes,
} = require('./validate');

const SEED_FILE = path.join(__dirname, 'seed.json');
const DEFAULT_STORE = path.join(__dirname, 'store.json');

let doctors = [];
let consultations = [];
let reviews = [];
const nextId = { doctors: 1, consultations: 1, reviews: 1 };
let snapshotStamp = null;
let loadedOnce = false;

const DOCTOR_STORED_KEYS = new Set(['id', 'fullName', 'specialty', 'experienceYears', 'pricePerHour', 'rating', 'about']);
const CONSULTATION_STORED_KEYS = new Set(['id', 'doctorId', 'patientName', 'date', 'startTime', 'endTime', 'format', 'status', 'price']);
const REVIEW_STORED_KEYS = new Set(['id', 'doctorId', 'author', 'rating', 'comment']);

function storeFile() {
  return process.env.STORE_PATH || DEFAULT_STORE;
}

function acceptableId(value) {
  const { MAX_ID } = getValidation();
  return Number.isInteger(value) && value >= 1 && value <= MAX_ID;
}

function knownKeys(item, allowed) {
  return Object.keys(item).every((key) => key === 'revision' || allowed.has(key));
}

function revisionStoredOk(item) {
  if (!Object.prototype.hasOwnProperty.call(item, 'revision')) return true;
  return Number.isInteger(item.revision) && item.revision >= 0 && item.revision <= 999999999;
}

function rememberRevision(item) {
  if (!Object.prototype.hasOwnProperty.call(item, 'revision')) item.revision = 0;
  return item;
}

function parseExpectedRevision(expected) {
  if (typeof expected === 'number' && Number.isInteger(expected) && expected >= 0 && expected <= 999999999) {
    return expected;
  }
  if (typeof expected === 'string' && /^(0|[1-9]\d{0,8})$/.test(expected.trim())) {
    const value = Number(expected.trim());
    if (value <= 999999999) return value;
  }
  return null;
}

function assertCurrentRevision(item, expected) {
  const current = Number.isInteger(item.revision) ? item.revision : 0;
  const given = parseExpectedRevision(expected);
  if (given == null) {
    throw httpError(400, 'Укажите номер версии записи revision целым числом от 0.');
  }
  if (given !== current) {
    const err = httpError(409, 'Запись уже изменена другим пользователем. Обновите данные и сохраните снова.');
    err.code = 'STALE_REVISION';
    throw err;
  }
}

function bumpRevision(item) {
  const current = Number.isInteger(item.revision) ? item.revision : 0;
  item.revision = current + 1;
}

function takeRevision(body) {
  if (!isPlainObject(body) || !Object.prototype.hasOwnProperty.call(body, 'revision')) {
    return { body, present: false, revision: undefined };
  }
  const copy = { ...body };
  const revision = copy.revision;
  delete copy.revision;
  return { body: copy, present: true, revision };
}

function storedDoctorOk(item) {
  if (!isPlainObject(item) || !knownKeys(item, DOCTOR_STORED_KEYS) || !acceptableId(item.id) || !revisionStoredOk(item)) return false;
  if ('rating' in item && (typeof item.rating !== 'number' || !Number.isFinite(item.rating) || item.rating < 0 || item.rating > 5)) {
    return false;
  }
  return validateDoctorInput({
    fullName: item.fullName,
    specialty: item.specialty,
    experienceYears: item.experienceYears,
    pricePerHour: item.pricePerHour,
    about: item.about == null ? '' : item.about,
  }).ok;
}

function storedConsultationOk(item, doctorIds) {
  if (!isPlainObject(item) || !knownKeys(item, CONSULTATION_STORED_KEYS) || !acceptableId(item.id) || !revisionStoredOk(item)) return false;
  if (!doctorIds.has(item.doctorId)) return false;
  const fields = { ...item };
  delete fields.id;
  delete fields.revision;
  return parseConsultationFields(fields, 'replace').ok;
}

function storedReviewOk(item, doctorIds) {
  if (!isPlainObject(item) || !knownKeys(item, REVIEW_STORED_KEYS) || !acceptableId(item.id) || !revisionStoredOk(item)) return false;
  if (!doctorIds.has(item.doctorId)) return false;
  const fields = { ...item };
  delete fields.id;
  delete fields.revision;
  return parseReviewFields(fields, { partial: false }).ok;
}

function takeValid(items, accept) {
  const kept = [];
  const seen = new Set();
  let skipped = 0;
  for (const item of items) {
    const id = item && item.id;
    if (!accept(item) || seen.has(id)) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    kept.push(rememberRevision(item));
  }
  return { kept, skipped };
}

function nextCounter(raw, key, items) {
  const floor = items.reduce((acc, item) => Math.max(acc, item.id), 0) + 1;
  const value = raw && Number.isInteger(raw[key]) ? raw[key] : 0;
  return Math.max(floor, value);
}

function reportSkipped(doctorsSkipped, consultationsSkipped, reviewsSkipped) {
  if (doctorsSkipped) {
    writeError('[store] Карточки врачей с некорректными полями пропущены и на сайт не выводятся.');
  }
  if (consultationsSkipped) {
    writeError('[store] Консультации с некорректной записью пропущены и на сайт не выводятся.');
  }
  if (reviewsSkipped) {
    writeError('[store] Отзывы с некорректной записью пропущены и на сайт не выводятся.');
  }
}

function persist() {
  const file = storeFile();
  const payload = `${JSON.stringify({ doctors, consultations, reviews, nextId }, null, 2)}\n`;
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, payload, 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    fs.copyFileSync(tmp, file);
    try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
  }
  try {
    const stat = fs.statSync(file);
    snapshotStamp = `${stat.mtimeMs}:${stat.size}`;
  } catch (err) {
    snapshotStamp = null;
  }
}

function ensureStore() {
  const file = storeFile();
  let stat;
  try {
    if (!loadedOnce && !fs.existsSync(file)) fs.copyFileSync(SEED_FILE, file);
    stat = fs.statSync(file);
  } catch (err) {
    snapshotStamp = null;
    writeError('[store] Не удалось прочитать файл хранилища.');
    throw httpError(500, 'Не удалось прочитать файл хранилища');
  }

  const stamp = `${stat.mtimeMs}:${stat.size}`;
  if (stamp === snapshotStamp) return;

  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    snapshotStamp = null;
    writeError('[store] Не удалось прочитать файл хранилища.');
    throw httpError(500, 'Не удалось прочитать файл хранилища');
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    snapshotStamp = null;
    writeError('[store] Файл хранилища повреждён: документ JSON разобрать нельзя.');
    throw httpError(500, 'Некорректный файл хранилища');
  }

  if (!isPlainObject(data) || !Array.isArray(data.doctors) || !Array.isArray(data.consultations) || !Array.isArray(data.reviews)) {
    snapshotStamp = null;
    writeError('[store] Файл хранилища повреждён: нет списков врачей, консультаций и отзывов.');
    throw httpError(500, 'Некорректный файл хранилища');
  }

  const pickedDoctors = takeValid(data.doctors, storedDoctorOk);
  const doctorIds = new Set(pickedDoctors.kept.map((item) => item.id));
  const pickedConsultations = takeValid(data.consultations, (item) => storedConsultationOk(item, doctorIds));
  const pickedReviews = takeValid(data.reviews, (item) => storedReviewOk(item, doctorIds));
  const rawNext = isPlainObject(data.nextId) ? data.nextId : {};

  doctors = pickedDoctors.kept;
  consultations = pickedConsultations.kept;
  reviews = pickedReviews.kept;
  nextId.doctors = nextCounter(rawNext, 'doctors', doctors);
  nextId.consultations = nextCounter(rawNext, 'consultations', consultations);
  nextId.reviews = nextCounter(rawNext, 'reviews', reviews);
  snapshotStamp = stamp;
  loadedOnce = true;
  reportSkipped(pickedDoctors.skipped, pickedConsultations.skipped, pickedReviews.skipped);
}

function parseId(raw) {
  const { MAX_ID } = getValidation();
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= MAX_ID) return raw;
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!/^[1-9]\d{0,8}$/.test(value)) return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1 || id > MAX_ID) return null;
  return id;
}

function paginate(items, query, sortFields) {
  const limits = getValidation();
  const details = [];
  if (query.page != null && String(query.page) !== '' && !/^[1-9]\d{0,5}$/.test(String(query.page))) {
    details.push('page: целое число ≥ 1 без ведущих нулей');
  }
  if (query.limit != null && String(query.limit) !== '' && !/^[1-9]\d{0,3}$/.test(String(query.limit))) {
    details.push('limit: целое число ≥ 1 без ведущих нулей');
  }
  if (query.order != null && String(query.order) !== '' && !['asc', 'desc'].includes(String(query.order))) {
    details.push('order: asc или desc');
  }
  if (query.sort != null && String(query.sort) !== '' && !sortFields.includes(String(query.sort))) {
    details.push(`sort: одно из ${sortFields.join(', ')}`);
  }
  if (query.q != null && String(query.q).length > limits.QUERY_Q_MAX) {
    details.push(`q: не длиннее ${limits.QUERY_Q_MAX} символов`);
  }
  if (details.length) throw httpError(400, 'Некорректные query-параметры', details);

  const page = Math.min(limits.PAGE_MAX, Math.max(1, parseInt(query.page, 10) || 1));
  const limit = Math.min(limits.LIMIT_MAX, Math.max(1, parseInt(query.limit, 10) || 10));
  const sort = sortFields.includes(query.sort) ? query.sort : 'id';
  const dir = query.order === 'desc' ? -1 : 1;
  const sorted = [...items].sort((a, b) => {
    if (a[sort] < b[sort]) return -1 * dir;
    if (a[sort] > b[sort]) return 1 * dir;
    return 0;
  });
  const start = (page - 1) * limit;
  return {
    data: sorted.slice(start, start + limit),
    meta: { page, limit, total: sorted.length },
  };
}

function findDoctor(id) {
  ensureStore();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return doctors.find((doctor) => doctor.id === parsed) || null;
}

function listDoctors() {
  ensureStore();
  return doctors;
}

function queryDoctors(query) {
  ensureStore();
  let items = [...doctors];
  if (query.specialty) {
    const specialty = String(query.specialty).toLowerCase();
    items = items.filter((doctor) => doctor.specialty.toLowerCase() === specialty);
  }
  if (query.q) {
    const needle = String(query.q).toLowerCase();
    items = items.filter((doctor) =>
      doctor.fullName.toLowerCase().includes(needle) || doctor.specialty.toLowerCase().includes(needle));
  }
  return paginate(items, query, ['id', 'fullName', 'pricePerHour', 'rating', 'experienceYears']);
}

function sameDoctor(left, right) {
  return String(left.fullName).toLowerCase() === String(right.fullName).toLowerCase()
    && String(left.specialty).toLowerCase() === String(right.specialty).toLowerCase();
}

function doctorDuplicate(fields, exceptId) {
  return doctors.some((doctor) => doctor.id !== exceptId && sameDoctor(doctor, fields));
}

function insertDoctor(fields, options = {}) {
  ensureStore();
  const limits = getValidation();
  if (doctors.length >= limits.MAX_DOCTORS) {
    throw httpError(400, `В каталоге уже ${limits.MAX_DOCTORS} врачей. Поднимите MAX_DOCTORS в config/validation.txt.`);
  }
  if (!options.skipDuplicateCheck && doctorDuplicate(fields)) {
    throw httpError(409, 'Такой врач с этой специализацией уже есть в списке');
  }
  const doctor = {
    id: nextId.doctors,
    fullName: fields.fullName,
    specialty: fields.specialty,
    experienceYears: fields.experienceYears,
    pricePerHour: fields.pricePerHour,
    rating: fields.rating ?? 0,
    about: fields.about || '',
    revision: 0,
  };
  nextId.doctors += 1;
  doctors.push(doctor);
  persist();
  return doctor;
}

function existingOr404(item, message) {
  if (!item) throw httpError(404, message);
  return item;
}

function replaceDoctor(id, fields, expectedRevision) {
  const doctor = existingOr404(findDoctor(id), 'Врач не найден');
  assertCurrentRevision(doctor, expectedRevision);
  if (doctorDuplicate(fields, doctor.id)) {
    throw httpError(409, 'Такой врач с этой специализацией уже есть в списке');
  }
  doctor.fullName = fields.fullName;
  doctor.specialty = fields.specialty;
  doctor.experienceYears = fields.experienceYears;
  doctor.pricePerHour = fields.pricePerHour;
  doctor.about = fields.about || '';
  if (fields.rating != null) doctor.rating = fields.rating;
  bumpRevision(doctor);
  persist();
  return doctor;
}

function patchDoctor(id, fields, expectedRevision) {
  const doctor = existingOr404(findDoctor(id), 'Врач не найден');
  assertCurrentRevision(doctor, expectedRevision);
  const next = { ...doctor, ...fields };
  if (doctorDuplicate(next, doctor.id)) {
    throw httpError(409, 'Такой врач с этой специализацией уже есть в списке');
  }
  Object.assign(doctor, fields);
  bumpRevision(doctor);
  persist();
  return doctor;
}

function removeDoctor(id) {
  ensureStore();
  const parsed = parseId(id);
  const index = doctors.findIndex((doctor) => doctor.id === parsed);
  if (index === -1) return 'missing';
  const doctorId = doctors[index].id;
  const busy = consultations.some((item) => item.doctorId === doctorId)
    || reviews.some((item) => item.doctorId === doctorId);
  if (busy) {
    throw httpError(409, 'Нельзя удалить врача, пока к нему привязаны консультации или отзывы');
  }
  doctors.splice(index, 1);
  persist();
  return 'deleted';
}

function addDoctor(input) {
  ensureStore();
  const checked = validateDoctorInput(input);
  if (!checked.ok) {
    return { errors: checked.errors, fieldErrors: checked.fieldErrors, form: checked.values };
  }
  if (doctorDuplicate(checked.values)) {
    return { errors: ['Такой врач с этой специализацией уже есть в списке'], form: checked.values };
  }
  const doctor = insertDoctor(checked.values, { skipDuplicateCheck: true });
  return { doctor, errors: [] };
}

function findConsultation(id) {
  ensureStore();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return consultations.find((item) => item.id === parsed) || null;
}

function consultationsOf(doctorId) {
  ensureStore();
  return consultations.filter((item) => item.doctorId === Number(doctorId));
}

function queryConsultations(query) {
  ensureStore();
  let items = [...consultations];
  if (query.doctorId) {
    const id = parseId(String(query.doctorId));
    if (id == null) throw httpError(400, 'Некорректные query-параметры', ['doctorId: целое положительное число']);
    items = items.filter((item) => item.doctorId === id);
  }
  if (query.status) {
    if (!['scheduled', 'completed', 'cancelled'].includes(String(query.status))) {
      throw httpError(400, 'Некорректные query-параметры', ['status: scheduled, completed или cancelled']);
    }
    items = items.filter((item) => item.status === query.status);
  }
  if (query.q) {
    const needle = String(query.q).toLowerCase();
    items = items.filter((item) => item.patientName.toLowerCase().includes(needle));
  }
  return paginate(items, query, ['id', 'date', 'price', 'patientName']);
}

function intervalsOverlap(left, right) {
  const leftStart = toMinutes(left.startTime);
  const leftEnd = toMinutes(left.endTime);
  const rightStart = toMinutes(right.startTime);
  const rightEnd = toMinutes(right.endTime);
  return leftStart < rightEnd && rightStart < leftEnd;
}

function findSlotConflict(fields, exceptId) {
  if (fields.status === 'cancelled') return null;
  return consultations.find((item) =>
    item.id !== exceptId
    && item.status !== 'cancelled'
    && Number(item.doctorId) === Number(fields.doctorId)
    && item.date === fields.date
    && intervalsOverlap(item, fields)) || null;
}

function assertNoSlotConflict(fields, exceptId) {
  const clash = findSlotConflict(fields, exceptId);
  if (!clash) return;
  throw httpError(
    409,
    'У этого врача уже есть консультация на эту дату в указанный интервал',
    [`занято консультацией ${clash.id}: ${clash.date} ${clash.startTime}–${clash.endTime}`],
  );
}

function insertConsultation(fields) {
  ensureStore();
  if (!findDoctor(fields.doctorId)) {
    throw httpError(400, 'Некорректные данные', ['doctorId: врач с таким идентификатором не найден']);
  }
  const limits = getValidation();
  if (consultations.length >= limits.MAX_CONSULTATIONS) {
    throw httpError(400, `Уже ${limits.MAX_CONSULTATIONS} консультаций. Поднимите MAX_CONSULTATIONS в config/validation.txt.`);
  }
  assertNoSlotConflict({ status: 'scheduled', ...fields });
  const item = { id: nextId.consultations, status: 'scheduled', ...fields, revision: 0 };
  nextId.consultations += 1;
  consultations.push(item);
  persist();
  return item;
}

function replaceConsultation(id, fields, expectedRevision) {
  const item = existingOr404(findConsultation(id), 'Консультация не найдена');
  assertCurrentRevision(item, expectedRevision);
  if (fields.doctorId != null && !findDoctor(fields.doctorId)) {
    throw httpError(400, 'Некорректные данные', ['doctorId: врач с таким идентификатором не найден']);
  }
  const next = { ...item, ...fields, id: item.id };
  assertNoSlotConflict(next, item.id);
  Object.assign(item, fields, { id: item.id });
  bumpRevision(item);
  persist();
  return item;
}

function patchConsultation(id, fields, expectedRevision) {
  return replaceConsultation(id, fields, expectedRevision);
}

function removeConsultation(id) {
  ensureStore();
  const parsed = parseId(id);
  const index = consultations.findIndex((item) => item.id === parsed);
  if (index === -1) return 'missing';
  consultations.splice(index, 1);
  persist();
  return 'deleted';
}

function cancelConsultation(id) {
  ensureStore();
  const item = findConsultation(id);
  if (!item) return null;
  if (item.status !== 'cancelled') {
    item.status = 'cancelled';
    bumpRevision(item);
    persist();
  }
  return item;
}

function findReview(id) {
  ensureStore();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return reviews.find((item) => item.id === parsed) || null;
}

function reviewsOf(doctorId) {
  ensureStore();
  return reviews.filter((item) => item.doctorId === Number(doctorId));
}

function refreshRating(doctorId) {
  const doctor = findDoctor(doctorId);
  if (!doctor) return;
  const list = reviewsOf(doctorId);
  if (!list.length) {
    doctor.rating = 0;
    persist();
    return;
  }
  const average = list.reduce((sum, item) => sum + item.rating, 0) / list.length;
  doctor.rating = Math.round(average * 10) / 10;
  persist();
}

function queryReviews(query) {
  ensureStore();
  let items = [...reviews];
  if (query.doctorId) {
    const id = parseId(String(query.doctorId));
    if (id == null) throw httpError(400, 'Некорректные query-параметры', ['doctorId: целое положительное число']);
    items = items.filter((item) => item.doctorId === id);
  }
  return paginate(items, query, ['id', 'rating', 'author']);
}

function insertReview(fields) {
  ensureStore();
  if (!findDoctor(fields.doctorId)) {
    throw httpError(400, 'Некорректные данные', ['doctorId: врач с таким идентификатором не найден']);
  }
  const limits = getValidation();
  if (reviews.length >= limits.MAX_REVIEWS) {
    throw httpError(400, `Уже ${limits.MAX_REVIEWS} отзывов. Поднимите MAX_REVIEWS в config/validation.txt.`);
  }
  const item = { id: nextId.reviews, ...fields, revision: 0 };
  nextId.reviews += 1;
  reviews.push(item);
  refreshRating(item.doctorId);
  return item;
}

function replaceReview(id, fields, expectedRevision) {
  const item = existingOr404(findReview(id), 'Отзыв не найден');
  assertCurrentRevision(item, expectedRevision);
  if (fields.doctorId != null && !findDoctor(fields.doctorId)) {
    throw httpError(400, 'Некорректные данные', ['doctorId: врач с таким идентификатором не найден']);
  }
  const previousDoctorId = item.doctorId;
  Object.assign(item, fields, { id: item.id });
  bumpRevision(item);
  refreshRating(previousDoctorId);
  if (item.doctorId !== previousDoctorId) refreshRating(item.doctorId);
  persist();
  return item;
}

function patchReview(id, fields, expectedRevision) {
  return replaceReview(id, fields, expectedRevision);
}

function removeReview(id) {
  ensureStore();
  const parsed = parseId(id);
  const index = reviews.findIndex((item) => item.id === parsed);
  if (index === -1) return 'missing';
  const doctorId = reviews[index].doctorId;
  reviews.splice(index, 1);
  refreshRating(doctorId);
  return 'deleted';
}

try {
  ensureStore();
  for (const doctor of doctors) refreshRating(doctor.id);
} catch (err) {
  if (!err || err.status !== 500) throw err;
}

module.exports = {
  takeRevision,
  parseId,
  listDoctors,
  findDoctor,
  queryDoctors,
  insertDoctor,
  replaceDoctor,
  patchDoctor,
  removeDoctor,
  addDoctor,
  findConsultation,
  consultationsOf,
  queryConsultations,
  insertConsultation,
  replaceConsultation,
  patchConsultation,
  removeConsultation,
  cancelConsultation,
  findReview,
  reviewsOf,
  queryReviews,
  insertReview,
  replaceReview,
  patchReview,
  removeReview,
};
