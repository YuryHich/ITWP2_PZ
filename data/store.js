const { Op } = require('sequelize');
const { sequelize, Doctor, Consultation, Review } = require('../models');
const { getValidation } = require('../config/loadValidation');
const { httpError } = require('../lib/httpError');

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

function plainDoctor(row) {
  if (!row) return null;
  const item = row.get ? row.get({ plain: true }) : { ...row };
  delete item.createdAt;
  delete item.updatedAt;
  item.pricePerHour = Number(item.pricePerHour);
  item.rating = Number(item.rating);
  item.revision = Number(item.revision) || 0;
  return item;
}

function plainConsultation(row) {
  if (!row) return null;
  const item = row.get ? row.get({ plain: true }) : { ...row };
  delete item.createdAt;
  delete item.updatedAt;
  item.price = Number(item.price);
  item.revision = Number(item.revision) || 0;
  if (item.doctor) {
    item.doctorName = item.doctor.fullName;
    item.specialty = item.doctor.specialty;
    delete item.doctor;
  }
  return item;
}

function plainReview(row) {
  if (!row) return null;
  const item = row.get ? row.get({ plain: true }) : { ...row };
  delete item.createdAt;
  delete item.updatedAt;
  item.revision = Number(item.revision) || 0;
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
  const current = Number.isInteger(Number(item.revision)) ? Number(item.revision) : 0;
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

function nextRevision(item) {
  const current = Number.isInteger(Number(item.revision)) ? Number(item.revision) : 0;
  return current + 1;
}

function takeRevision(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.prototype.hasOwnProperty.call(body, 'revision')) {
    return { body, present: false, revision: undefined };
  }
  const copy = { ...body };
  const revision = copy.revision;
  delete copy.revision;
  return { body: copy, present: true, revision };
}

function toMinutes(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || '');
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function intervalsOverlap(left, right) {
  const leftStart = toMinutes(left.startTime);
  const leftEnd = toMinutes(left.endTime);
  const rightStart = toMinutes(right.startTime);
  const rightEnd = toMinutes(right.endTime);
  if (leftStart == null || leftEnd == null || rightStart == null || rightEnd == null) return false;
  return leftStart < rightEnd && rightStart < leftEnd;
}

async function assertNoSlotConflict(fields, exceptId) {
  if (fields.status === 'cancelled') return;
  const where = {
    doctorId: fields.doctorId,
    date: fields.date,
    status: { [Op.ne]: 'cancelled' },
  };
  if (exceptId) where.id = { [Op.ne]: exceptId };
  const rows = await Consultation.findAll({ where });
  const clash = rows.find((row) => intervalsOverlap(row, fields));
  if (!clash) return;
  const err = httpError(
    409,
    'У этого врача уже есть консультация на эту дату в указанный интервал',
    [`занято консультацией ${clash.id}: ${clash.date} ${clash.startTime}–${clash.endTime}`],
  );
  err.code = 'SLOT_CONFLICT';
  throw err;
}

function parseListQuery(query, sortFields) {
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
  const order = query.order === 'desc' ? 'DESC' : 'ASC';
  return { page, limit, sort, order, offset: (page - 1) * limit };
}

async function listDoctors() {
  const rows = await Doctor.findAll({ order: [['id', 'ASC']] });
  return rows.map(plainDoctor);
}

async function findDoctor(id) {
  const parsed = parseId(id);
  if (parsed == null) return null;
  return plainDoctor(await Doctor.findByPk(parsed));
}

async function queryDoctors(query) {
  const { page, limit, sort, order, offset } = parseListQuery(
    query,
    ['id', 'fullName', 'pricePerHour', 'rating', 'experienceYears'],
  );
  const where = {};
  if (query.specialty) where.specialty = query.specialty;
  if (query.q) {
    const needle = `%${String(query.q)}%`;
    where[Op.or] = [
      { fullName: { [Op.iLike]: needle } },
      { specialty: { [Op.iLike]: needle } },
    ];
  }
  const result = await Doctor.findAndCountAll({
    where,
    order: [[sort, order]],
    limit,
    offset,
  });
  return {
    data: result.rows.map(plainDoctor),
    meta: { page, limit, total: result.count },
  };
}

async function insertDoctor(fields) {
  const limits = getValidation();
  const count = await Doctor.count();
  if (count >= limits.MAX_DOCTORS) {
    throw httpError(400, `В каталоге уже ${limits.MAX_DOCTORS} врачей. Поднимите MAX_DOCTORS в config/validation.txt.`);
  }
  const row = await Doctor.create({
    fullName: fields.fullName,
    specialty: fields.specialty,
    experienceYears: fields.experienceYears,
    pricePerHour: fields.pricePerHour,
    rating: fields.rating ?? 0,
    about: fields.about || '',
    revision: 0,
  });
  return plainDoctor(row);
}

async function replaceDoctor(id, fields, expectedRevision) {
  const row = await Doctor.findByPk(parseId(id));
  assertCurrentRevision(row, expectedRevision);
  await row.update({
    fullName: fields.fullName,
    specialty: fields.specialty,
    experienceYears: fields.experienceYears,
    pricePerHour: fields.pricePerHour,
    about: fields.about || '',
    revision: nextRevision(row),
  });
  return plainDoctor(row);
}

async function patchDoctor(id, fields, expectedRevision) {
  const row = await Doctor.findByPk(parseId(id));
  assertCurrentRevision(row, expectedRevision);
  const next = { ...fields, revision: nextRevision(row) };
  delete next.rating;
  await row.update(next);
  return plainDoctor(row);
}

async function removeDoctor(id) {
  const parsed = parseId(id);
  const row = await Doctor.findByPk(parsed);
  if (!row) return 'missing';
  const busy = (await Consultation.count({ where: { doctorId: parsed } }))
    + (await Review.count({ where: { doctorId: parsed } }));
  if (busy) {
    throw httpError(409, 'Нельзя удалить врача, пока к нему привязаны консультации или отзывы');
  }
  await row.destroy();
  return 'deleted';
}

async function addDoctor(input) {
  const errors = [];
  const limits = getValidation();
  const fullName = String(input.fullName || '').trim();
  const specialty = String(input.specialty || '').trim();
  const about = String(input.about || '').trim();
  let experienceText = String(input.experienceYears ?? '').trim();
  if (experienceText.startsWith('+')) experienceText = experienceText.slice(1);
  let priceText = String(input.pricePerHour ?? '').trim();
  if (priceText.startsWith('+')) priceText = priceText.slice(1);
  const experienceYears = Number(String(experienceText).replace(',', '.'));
  const pricePerHour = Number(String(priceText).replace(',', '.'));

  if (!fullName) errors.push('Укажите ФИО врача');
  else if (fullName.length > limits.MAX_FULL_NAME) errors.push(`ФИО не длиннее ${limits.MAX_FULL_NAME} символов`);
  if (/[<>]/.test(fullName) || /https?:\/\//i.test(fullName)) errors.push('ФИО содержит недопустимые символы');
  if (!specialty) errors.push('Укажите специализацию');
  else if (specialty.length > limits.MAX_SPECIALTY) errors.push(`Специализация не длиннее ${limits.MAX_SPECIALTY} символов`);
  if (!experienceText) errors.push('Укажите стаж');
  else if (Number.isFinite(experienceYears) && experienceYears === 0) {
    /* ноль допустим */
  } else if (Number.isFinite(experienceYears) && (experienceYears < limits.MIN_EXPERIENCE || experienceYears > limits.MAX_EXPERIENCE)) {
    errors.push(`Стаж должен быть от ${limits.MIN_EXPERIENCE} до ${limits.MAX_EXPERIENCE} лет`);
  } else if (!Number.isInteger(experienceYears) || !/^(0|[1-9]\d*)$/.test(experienceText.replace(/^-0$/, '0'))) {
    errors.push('Стаж должен быть целым числом без ведущих нулей');
  }
  if (!priceText) errors.push('Укажите стоимость часа');
  else if (Number.isFinite(pricePerHour) && (pricePerHour < limits.MIN_PRICE || pricePerHour > limits.MAX_PRICE)) {
    errors.push(`Стоимость часа должна быть от ${limits.MIN_PRICE} до ${limits.MAX_PRICE} BYN`);
  } else if (Number.isFinite(pricePerHour) && pricePerHour === 0) {
    /* ноль допустим */
  } else if (!Number.isFinite(pricePerHour)
    || ((String(priceText).replace(',', '.').split('.')[1] || '').length > 2)
    || !/^(0|[1-9]\d*)(?:\.\d{1,2})?$/.test(String(priceText).replace(',', '.').replace(/^[+-]?0(?:\.0+)?$/, '0'))) {
    errors.push('Стоимость часа должна быть числом без ведущих нулей');
  }
  if (about.length > limits.MAX_ABOUT) errors.push(`Описание не длиннее ${limits.MAX_ABOUT} символов`);
  if (errors.length) return { errors };

  const doctor = await insertDoctor({ fullName, specialty, about, experienceYears, pricePerHour });
  return { doctor, errors: [] };
}

async function findConsultation(id) {
  const parsed = parseId(id);
  if (parsed == null) return null;
  return plainConsultation(await Consultation.findByPk(parsed));
}

async function consultationsOf(doctorId) {
  const rows = await Consultation.findAll({
    where: { doctorId: Number(doctorId) },
    order: [['id', 'ASC']],
  });
  return rows.map(plainConsultation);
}

async function queryConsultations(query, userId) {
  const { page, limit, sort, order, offset } = parseListQuery(query, ['id', 'date', 'price', 'patientName']);
  if (!userId) return { data: [], meta: { page, limit, total: 0 } };
  const where = { userId: Number(userId) };
  if (query.doctorId) {
    const id = parseId(String(query.doctorId));
    if (id == null) throw httpError(400, 'Некорректные query-параметры', ['doctorId: целое положительное число']);
    where.doctorId = id;
  }
  if (query.status) {
    if (!['scheduled', 'completed', 'cancelled'].includes(String(query.status))) {
      throw httpError(400, 'Некорректные query-параметры', ['status: scheduled, completed или cancelled']);
    }
    where.status = query.status;
  }
  if (query.q) where.patientName = { [Op.iLike]: `%${String(query.q)}%` };
  const options = { where, order: [[sort, order]], limit, offset };
  if (String(query.withDoctor) === '1') {
    options.include = [{ model: Doctor, as: 'doctor', attributes: ['fullName', 'specialty'] }];
  }
  const result = await Consultation.findAndCountAll(options);
  return { data: result.rows.map(plainConsultation), meta: { page, limit, total: result.count } };
}

async function insertConsultation(fields, userId) {
  const limits = getValidation();
  if (!userId) throw httpError(401, 'Нужна авторизация. Войдите и повторите запись.');
  const own = await Consultation.count({ where: { userId: Number(userId) } });
  if (own >= limits.MAX_APPOINTMENTS) {
    const err = httpError(400, `Не больше ${limits.MAX_APPOINTMENTS} записей.`, { max: limits.MAX_APPOINTMENTS });
    err.code = 'APPOINTMENT_LIMIT';
    throw err;
  }
  if ((await Consultation.count()) >= limits.MAX_CONSULTATIONS) {
    throw httpError(400, `Уже ${limits.MAX_CONSULTATIONS} консультаций. Поднимите MAX_CONSULTATIONS в config/validation.txt.`);
  }
  await assertNoSlotConflict({ status: 'scheduled', ...fields });
  const row = await Consultation.create({
    status: 'scheduled',
    revision: 0,
    userId: Number(userId),
    ...fields,
  });
  return plainConsultation(row);
}

async function replaceConsultation(id, fields, expectedRevision) {
  const row = await Consultation.findByPk(parseId(id));
  assertCurrentRevision(row, expectedRevision);
  const next = { ...row.get({ plain: true }), ...fields, id: row.id };
  await assertNoSlotConflict(next, row.id);
  await row.update({ ...fields, revision: nextRevision(row) });
  return plainConsultation(row);
}

async function patchConsultation(id, fields, expectedRevision) {
  return replaceConsultation(id, fields, expectedRevision);
}

async function removeConsultation(id) {
  const row = await Consultation.findByPk(parseId(id));
  if (!row) return 'missing';
  await row.destroy();
  return 'deleted';
}

async function cancelConsultation(id) {
  const row = await Consultation.findByPk(parseId(id));
  if (!row) return null;
  if (row.status !== 'cancelled') {
    await row.update({ status: 'cancelled', revision: nextRevision(row) });
  }
  return plainConsultation(row);
}

async function findReview(id) {
  const parsed = parseId(id);
  if (parsed == null) return null;
  return plainReview(await Review.findByPk(parsed));
}

async function reviewsOf(doctorId) {
  const rows = await Review.findAll({ where: { doctorId: Number(doctorId) }, order: [['id', 'ASC']] });
  return rows.map(plainReview);
}

async function refreshRating(doctorId) {
  const doctor = await Doctor.findByPk(doctorId);
  if (!doctor) return;
  const list = await Review.findAll({ where: { doctorId } });
  if (!list.length) {
    await doctor.update({ rating: 0 });
    return;
  }
  const average = list.reduce((sum, item) => sum + item.rating, 0) / list.length;
  await doctor.update({ rating: Math.round(average * 10) / 10 });
}

async function queryReviews(query) {
  const { page, limit, sort, order, offset } = parseListQuery(query, ['id', 'rating', 'author']);
  const where = {};
  if (query.doctorId) {
    const id = parseId(String(query.doctorId));
    if (id == null) throw httpError(400, 'Некорректные query-параметры', ['doctorId: целое положительное число']);
    where.doctorId = id;
  }
  const result = await Review.findAndCountAll({ where, order: [[sort, order]], limit, offset });
  return { data: result.rows.map(plainReview), meta: { page, limit, total: result.count } };
}

async function insertReview(fields) {
  const limits = getValidation();
  if ((await Review.count()) >= limits.MAX_REVIEWS) {
    throw httpError(400, `Уже ${limits.MAX_REVIEWS} отзывов. Поднимите MAX_REVIEWS в config/validation.txt.`);
  }
  const row = await Review.create({ ...fields, revision: 0 });
  await refreshRating(row.doctorId);
  return plainReview(row);
}

async function replaceReview(id, fields, expectedRevision) {
  const row = await Review.findByPk(parseId(id));
  assertCurrentRevision(row, expectedRevision);
  const previousDoctorId = row.doctorId;
  await row.update({ ...fields, revision: nextRevision(row) });
  await refreshRating(previousDoctorId);
  if (row.doctorId !== previousDoctorId) await refreshRating(row.doctorId);
  return plainReview(row);
}

async function patchReview(id, fields, expectedRevision) {
  return replaceReview(id, fields, expectedRevision);
}

async function removeReview(id) {
  const row = await Review.findByPk(parseId(id));
  if (!row) return 'missing';
  const doctorId = row.doctorId;
  await row.destroy();
  await refreshRating(doctorId);
  return 'deleted';
}

async function initDatabase() {
  await sequelize.authenticate();
}

module.exports = {
  parseId,
  initDatabase,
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
  takeRevision,
};
