const fs = require('fs');
const path = require('path');
const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');
const { writeError } = require('../lib/fileLog');
const { validateDoctorInput, toMinutes } = require('./validate');

const SEED_FILE = path.join(__dirname, 'seed.json');
const DEFAULT_STORE = path.join(__dirname, 'store.json');

let doctors = [];
let consultations = [];
let reviews = [];
const nextId = { doctors: 1, consultations: 1, reviews: 1 };

function storeFile() {
  return process.env.STORE_PATH || DEFAULT_STORE;
}

function assertStoreReadable() {
  try {
    fs.readFileSync(storeFile());
  } catch (err) {
    throw httpError(500, 'Не удалось прочитать файл хранилища');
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
}

function loadFromDisk() {
  const file = storeFile();
  try {
    if (!fs.existsSync(file)) fs.copyFileSync(SEED_FILE, file);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(data.doctors) || !Array.isArray(data.consultations) || !Array.isArray(data.reviews)) {
      throw new Error('неполный снимок');
    }
    doctors = data.doctors;
    consultations = data.consultations;
    reviews = data.reviews;
    Object.assign(nextId, data.nextId || {});
  } catch (err) {
    writeError(`[store] ${err.message}. Берём seed.`);
    const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    doctors = seed.doctors;
    consultations = seed.consultations;
    reviews = seed.reviews;
    Object.assign(nextId, seed.nextId);
    persist();
  }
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
  assertStoreReadable();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return doctors.find((doctor) => doctor.id === parsed) || null;
}

function listDoctors() {
  assertStoreReadable();
  return doctors;
}

function queryDoctors(query) {
  assertStoreReadable();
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
  };
  nextId.doctors += 1;
  doctors.push(doctor);
  persist();
  return doctor;
}

function replaceDoctor(id, fields) {
  const doctor = findDoctor(id);
  if (doctorDuplicate(fields, doctor.id)) {
    throw httpError(409, 'Такой врач с этой специализацией уже есть в списке');
  }
  doctor.fullName = fields.fullName;
  doctor.specialty = fields.specialty;
  doctor.experienceYears = fields.experienceYears;
  doctor.pricePerHour = fields.pricePerHour;
  doctor.about = fields.about || '';
  if (fields.rating != null) doctor.rating = fields.rating;
  persist();
  return doctor;
}

function patchDoctor(id, fields) {
  const doctor = findDoctor(id);
  const next = { ...doctor, ...fields };
  if (doctorDuplicate(next, doctor.id)) {
    throw httpError(409, 'Такой врач с этой специализацией уже есть в списке');
  }
  Object.assign(doctor, fields);
  persist();
  return doctor;
}

function removeDoctor(id) {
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
  assertStoreReadable();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return consultations.find((item) => item.id === parsed) || null;
}

function consultationsOf(doctorId) {
  assertStoreReadable();
  return consultations.filter((item) => item.doctorId === Number(doctorId));
}

function queryConsultations(query) {
  assertStoreReadable();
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
  const limits = getValidation();
  if (consultations.length >= limits.MAX_CONSULTATIONS) {
    throw httpError(400, `Уже ${limits.MAX_CONSULTATIONS} консультаций. Поднимите MAX_CONSULTATIONS в config/validation.txt.`);
  }
  assertNoSlotConflict({ status: 'scheduled', ...fields });
  const item = { id: nextId.consultations, status: 'scheduled', ...fields };
  nextId.consultations += 1;
  consultations.push(item);
  persist();
  return item;
}

function replaceConsultation(id, fields) {
  const item = findConsultation(id);
  const next = { ...item, ...fields, id: item.id };
  assertNoSlotConflict(next, item.id);
  Object.assign(item, fields, { id: item.id });
  persist();
  return item;
}

function patchConsultation(id, fields) {
  return replaceConsultation(id, fields);
}

function removeConsultation(id) {
  const parsed = parseId(id);
  const index = consultations.findIndex((item) => item.id === parsed);
  if (index === -1) return 'missing';
  consultations.splice(index, 1);
  persist();
  return 'deleted';
}

function cancelConsultation(id) {
  const item = findConsultation(id);
  if (!item) return null;
  item.status = 'cancelled';
  persist();
  return item;
}

function findReview(id) {
  assertStoreReadable();
  const parsed = parseId(id);
  if (parsed == null) return null;
  return reviews.find((item) => item.id === parsed) || null;
}

function reviewsOf(doctorId) {
  assertStoreReadable();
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
  assertStoreReadable();
  let items = [...reviews];
  if (query.doctorId) {
    const id = parseId(String(query.doctorId));
    if (id == null) throw httpError(400, 'Некорректные query-параметры', ['doctorId: целое положительное число']);
    items = items.filter((item) => item.doctorId === id);
  }
  return paginate(items, query, ['id', 'rating', 'author']);
}

function insertReview(fields) {
  const limits = getValidation();
  if (reviews.length >= limits.MAX_REVIEWS) {
    throw httpError(400, `Уже ${limits.MAX_REVIEWS} отзывов. Поднимите MAX_REVIEWS в config/validation.txt.`);
  }
  const item = { id: nextId.reviews, ...fields };
  nextId.reviews += 1;
  reviews.push(item);
  refreshRating(item.doctorId);
  return item;
}

function replaceReview(id, fields) {
  const item = findReview(id);
  const previousDoctorId = item.doctorId;
  Object.assign(item, fields, { id: item.id });
  refreshRating(previousDoctorId);
  if (item.doctorId !== previousDoctorId) refreshRating(item.doctorId);
  persist();
  return item;
}

function patchReview(id, fields) {
  return replaceReview(id, fields);
}

function removeReview(id) {
  const parsed = parseId(id);
  const index = reviews.findIndex((item) => item.id === parsed);
  if (index === -1) return 'missing';
  const doctorId = reviews[index].doctorId;
  reviews.splice(index, 1);
  refreshRating(doctorId);
  return 'deleted';
}

loadFromDisk();
for (const doctor of doctors) refreshRating(doctor.id);

module.exports = {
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
