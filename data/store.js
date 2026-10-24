/**
 * Список врачей живёт в памяти и дублируется в data/store.json,
 * чтобы перезапуск сервера не стирал добавленные карточки.
 * Если файла ещё нет, он копируется из data/seed.json.
 */

const fs = require('fs');
const path = require('path');
const {
  getValidation,
  parseDoctorId,
  formSnapshot,
  validateDoctorInput,
} = require('./validate');
const { writeError } = require('../lib/fileLog');
const { HttpError } = require('../middleware/httpError');

const SEED_FILE = path.join(__dirname, 'seed.json');
const DEFAULT_STORE = path.join(__dirname, 'store.json');

let doctors = [];
let nextDoctorId = 1;

function storeFile() {
  return process.env.STORE_PATH || DEFAULT_STORE;
}

function assertStoreReadable() {
  try {
    fs.readFileSync(storeFile());
  } catch (err) {
    throw new HttpError(500, 'Не удалось прочитать файл хранилища');
  }
}

function persist() {
  const file = storeFile();
  const payload = `${JSON.stringify({ doctors, nextDoctorId }, null, 2)}\n`;
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, payload, 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (err) {
    fs.copyFileSync(tmp, file);
    try { fs.unlinkSync(tmp); } catch (unlinkErr) { /* ignore */ }
  }
}

function loadFromDisk() {
  const file = storeFile();
  try {
    if (!fs.existsSync(file)) {
      fs.copyFileSync(SEED_FILE, file);
    }
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!data || !Array.isArray(data.doctors)) {
      throw new Error('ожидался объект с массивом doctors');
    }
    doctors = data.doctors;
    const maxId = doctors.reduce((acc, item) => {
      const id = Number(item && item.id);
      return Number.isInteger(id) && id > acc ? id : acc;
    }, 0);
    const savedNext = Number(data.nextDoctorId);
    nextDoctorId = Number.isInteger(savedNext) && savedNext > maxId ? savedNext : maxId + 1;
  } catch (err) {
    writeError(`[store] не удалось прочитать ${file}: ${err.message}. Берём seed.`);
    const seed = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    doctors = seed.doctors;
    nextDoctorId = seed.nextDoctorId;
    persist();
  }
}

loadFromDisk();

function cloneDoctor(doctor) {
  return { ...doctor };
}

function listDoctors() {
  assertStoreReadable();
  return doctors.map(cloneDoctor);
}

function findDoctor(id) {
  assertStoreReadable();
  const parsed = parseDoctorId(id);
  if (parsed == null) return null;
  const doctor = doctors.find((item) => item.id === parsed);
  return doctor ? cloneDoctor(doctor) : null;
}

function sameDoctor(left, right) {
  return left.fullName.toLowerCase() === right.fullName.toLowerCase()
    && left.specialty.toLowerCase() === right.specialty.toLowerCase();
}

function addDoctor(input) {
  const limits = getValidation();
  const checked = validateDoctorInput(input);
  if (!checked.ok) {
    return {
      errors: checked.errors,
      fieldErrors: checked.fieldErrors,
      form: checked.values,
    };
  }

  if (doctors.length >= limits.MAX_DOCTORS) {
    return {
      errors: [`В каталоге уже ${limits.MAX_DOCTORS} карточек. Новые нельзя добавить, пока не удалите часть записей или не поднимите MAX_DOCTORS в config/validation.txt.`],
      fieldErrors: {},
      form: formSnapshot(input),
    };
  }

  const duplicate = doctors.some((doctor) => sameDoctor(doctor, checked.values));
  if (duplicate) {
    return {
      errors: ['Такой врач с этой специализацией уже есть в списке'],
      fieldErrors: { fullName: 'Карточка с такими ФИО и специализацией уже создана' },
      form: formSnapshot(input),
    };
  }

  if (nextDoctorId > limits.MAX_ID) {
    return {
      errors: ['Исчерпан диапазон идентификаторов. Поднимите MAX_ID в config/validation.txt.'],
      fieldErrors: {},
      form: formSnapshot(input),
    };
  }

  const doctor = {
    id: nextDoctorId,
    fullName: checked.values.fullName,
    specialty: checked.values.specialty,
    experienceYears: checked.values.experienceYears,
    pricePerHour: checked.values.pricePerHour,
    rating: 0,
    about: checked.values.about || 'Карточка добавлена через форму на сайте.',
  };
  nextDoctorId += 1;
  doctors.push(doctor);
  persist();
  return { doctor: cloneDoctor(doctor), errors: [], fieldErrors: {}, form: formSnapshot(doctor) };
}

module.exports = { listDoctors, findDoctor, addDoctor, parseDoctorId };
