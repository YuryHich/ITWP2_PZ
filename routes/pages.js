const express = require('express');
const store = require('../data/store');
const {
  requireLogin,
  requireAdmin,
  login,
  logout,
} = require('../middleware/auth');
const trimBody = require('../middleware/trimBody');
const { neverCrash, httpError } = require('../lib/httpError');
const { getValidation } = require('../config/loadValidation');
const { parseReviewFields, parseConsultationFields, toMinutes, validateDoctorInput } = require('../data/validate');

const router = express.Router();

const REVIEW_FIELDS = Object.freeze(['author', 'rating', 'comment']);
const CONSULTATION_FIELDS = Object.freeze(['patientName', 'date', 'startTime', 'endTime', 'format', 'price']);
const DOCTOR_FORM_FIELDS = Object.freeze(['fullName', 'specialty', 'experienceYears', 'pricePerHour', 'about']);
const CONSULTATION_EDIT_FIELDS = Object.freeze(['patientName', 'date', 'startTime', 'endTime', 'format', 'status', 'price']);

const DONE = Object.freeze({
  'review-added': { type: 'success', text: 'Отзыв добавлен. Рейтинг врача пересчитан.' },
  'consultation-added': { type: 'success', text: 'Консультация назначена.' },
  'review-deleted': { type: 'success', text: 'Отзыв удалён. Рейтинг врача пересчитан.' },
  'consultation-deleted': { type: 'success', text: 'Консультация удалена.' },
  'doctor-deleted': { type: 'success', text: 'Карточка врача удалена из каталога.' },
  'doctor-busy': {
    type: 'error',
    status: 409,
    text: 'Карточку нельзя удалить, пока к врачу привязаны консультации или отзывы. Сначала удалите их кнопками в списках ниже.',
  },
  'review-gone': { type: 'error', status: 404, text: 'Этот отзыв уже удалён в другой вкладке или другим пользователем.' },
  'consultation-gone': { type: 'error', status: 404, text: 'Эта консультация уже удалена в другой вкладке или другим пользователем.' },
  'doctor-updated': { type: 'success', text: 'Карточка врача сохранена.' },
  'consultation-updated': { type: 'success', text: 'Консультация сохранена.' },
});

function doneNotices(req) {
  const key = req.query && req.query.done;
  if (typeof key !== 'string' || !Object.prototype.hasOwnProperty.call(DONE, key)) return [];
  return [DONE[key]];
}

function existingDoctorKeys(exceptId) {
  return store.listDoctors()
    .filter((doctor) => doctor.id !== exceptId)
    .map((doctor) => (
      `${String(doctor.fullName || '').trim().toLowerCase()}\n${String(doctor.specialty || '').trim().toLowerCase()}`
    ));
}

function isoDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function bookingWindow() {
  const now = new Date();
  const days = getValidation().BOOKING_DAYS_AHEAD;
  const last = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return {
    today: isoDate(now),
    lastDay: isoDate(last),
    days,
    nowMinutes: now.getHours() * 60 + now.getMinutes(),
  };
}

function bookingErrors(values, window, previous) {
  const status = values.status || 'scheduled';
  if (status !== 'scheduled') return [];
  if (previous && previous.date === values.date && previous.startTime === values.startTime) return [];
  if (!values.date) return [];
  if (values.date < window.today) return ['Дата консультации не может быть раньше сегодняшнего дня'];
  if (values.date > window.lastDay) return [`Записаться можно не дальше чем на ${window.days} дней вперёд`];
  if (values.date === window.today && values.startTime && toMinutes(values.startTime) <= window.nowMinutes) {
    return ['Время начала на сегодня уже прошло. Выберите более позднее время или другой день'];
  }
  return [];
}

function rawFields(body, keys) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const out = {};
  for (const key of keys) out[key] = source[key];
  return out;
}

function formSnapshot(body, keys) {
  const raw = rawFields(body, keys);
  const out = {};
  for (const key of keys) {
    const value = raw[key];
    out[key] = typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)) ? String(value) : '';
  }
  return out;
}

function splitMeta(body) {
  const source = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const touched = typeof source.touched === 'string'
    ? source.touched.split(',').map((part) => part.trim()).filter(Boolean)
    : [];
  const rest = { ...source };
  delete rest.revision;
  delete rest.touched;
  return { rest, revision: source.revision, touched };
}

function mergeForm(keys, touched, submitted, current) {
  const picked = new Set(touched);
  const out = {};
  keys.forEach((key) => {
    if (picked.has(key)) out[key] = submitted[key];
    else out[key] = current[key] == null ? '' : String(current[key]);
  });
  return out;
}

function doctorFormFrom(doctor) {
  return {
    fullName: doctor.fullName,
    specialty: doctor.specialty,
    experienceYears: String(doctor.experienceYears),
    pricePerHour: String(doctor.pricePerHour),
    about: doctor.about || '',
  };
}

function consultationFormFrom(item) {
  return {
    patientName: item.patientName,
    date: item.date,
    startTime: item.startTime,
    endTime: item.endTime,
    format: item.format,
    status: item.status,
    price: String(item.price),
  };
}

function blankReview(user) {
  return { author: user.role === 'patient' ? user.name : '', rating: '', comment: '' };
}

function blankConsultation(user, doctor) {
  return {
    patientName: user.role === 'patient' ? user.name : '',
    date: '',
    startTime: '',
    endTime: '',
    format: '',
    price: String(doctor.pricePerHour),
  };
}

function itemModel(req, doctor, extra = {}) {
  const consultations = store.consultationsOf(doctor.id);
  return {
    title: doctor.fullName,
    doctor,
    consultations,
    reviews: store.reviewsOf(doctor.id),
    booking: bookingWindow(),
    busySlots: consultations
      .filter((item) => item.status !== 'cancelled')
      .map((item) => ({
        id: item.id,
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
      })),
    reviewForm: extra.reviewForm || blankReview(req.user),
    reviewErrors: extra.reviewErrors || [],
    reviewCode: extra.reviewCode || 400,
    consultationForm: extra.consultationForm || blankConsultation(req.user, doctor),
    consultationErrors: extra.consultationErrors || [],
    consultationCode: extra.consultationCode || 400,
    doctorForm: extra.doctorForm || doctorFormFrom(doctor),
    doctorErrors: extra.doctorErrors || [],
    doctorCode: extra.doctorCode || 400,
    doctorRevision: extra.doctorRevision != null
      ? extra.doctorRevision
      : (Number.isInteger(doctor.revision) ? doctor.revision : 0),
    consultationEdits: extra.consultationEdits || {},
    existingKeys: existingDoctorKeys(doctor.id),
  };
}

function renderGone(req, res, message) {
  res.status(404).render('error', {
    title: 'Запись не найдена',
    status: 404,
    message,
    url: String(req.originalUrl || '').slice(0, getValidation().SHORT_URL_MAX),
  });
}

function doctorIdFromParams(req) {
  const id = store.parseId(req.params.id);
  if (id == null) {
    throw httpError(400, 'Идентификатор врача должен быть целым положительным числом без ведущих нулей.');
  }
  return id;
}

router.get('/', neverCrash((req, res) => {
  res.locals.notices = doneNotices(req);
  res.render('index', {
    title: 'Врачи',
    doctors: store.listDoctors(),
  });
}));

router.get('/item/:id', neverCrash((req, res, next) => {
  if (store.parseId(req.params.id) == null) {
    return next(httpError(400, 'Идентификатор врача должен быть целым положительным числом без ведущих нулей.'));
  }
  const doctor = store.findDoctor(req.params.id);
  if (!doctor) return next(httpError(404, 'Карточка врача с таким идентификатором не найдена.'));
  res.locals.notices = doneNotices(req);
  res.render('item', itemModel(req, doctor));
}));

router.post(
  '/item/:id/reviews',
  requireLogin('Оставить отзыв может только вошедший пользователь. Войдите и отправьте форму снова.'),
  trimBody,
  neverCrash((req, res) => {
    const doctorId = doctorIdFromParams(req);
    const doctor = store.findDoctor(doctorId);
    if (!doctor) {
      return renderGone(req, res, 'Карточка врача удалена, пока заполнялась форма. Отзыв не сохранён.');
    }
    const reviewForm = formSnapshot(req.body, REVIEW_FIELDS);
    const checked = parseReviewFields({ doctorId, ...rawFields(req.body, REVIEW_FIELDS) }, { partial: false });
    if (!checked.ok) {
      return res.status(400).render('item', itemModel(req, doctor, { reviewForm, reviewErrors: checked.errors }));
    }
    try {
      store.insertReview(checked.values);
    } catch (err) {
      if (!err || !err.expose || err.status >= 500) throw err;
      return res.status(err.status).render('item', itemModel(req, doctor, {
        reviewForm,
        reviewErrors: [err.message],
        reviewCode: err.status,
      }));
    }
    return res.redirect(303, `/item/${doctorId}?done=review-added`);
  }),
);

router.post(
  '/item/:id/consultations',
  requireLogin('Назначить консультацию может только вошедший пользователь. Войдите и отправьте форму снова.'),
  trimBody,
  neverCrash((req, res) => {
    const doctorId = doctorIdFromParams(req);
    const doctor = store.findDoctor(doctorId);
    if (!doctor) {
      return renderGone(req, res, 'Карточка врача удалена, пока заполнялась форма. Консультация не назначена.');
    }
    const consultationForm = formSnapshot(req.body, CONSULTATION_FIELDS);
    const checked = parseConsultationFields(
      { doctorId, ...rawFields(req.body, CONSULTATION_FIELDS) },
      'create',
    );
    const errors = [...checked.errors, ...bookingErrors(checked.values, bookingWindow())];
    if (errors.length) {
      return res.status(400).render('item', itemModel(req, doctor, { consultationForm, consultationErrors: errors }));
    }
    try {
      store.insertConsultation({ ...checked.values, status: 'scheduled' });
    } catch (err) {
      if (!err || !err.expose || err.status >= 500) throw err;
      return res.status(err.status).render('item', itemModel(req, doctor, {
        consultationForm,
        consultationErrors: [err.message, ...(Array.isArray(err.details) ? err.details : [])],
        consultationCode: err.status,
      }));
    }
    return res.redirect(303, `/item/${doctorId}?done=consultation-added`);
  }),
);

router.post('/item/:id', requireAdmin, trimBody, neverCrash((req, res) => {
  const doctorId = doctorIdFromParams(req);
  let doctor = store.findDoctor(doctorId);
  if (!doctor) {
    return renderGone(req, res, 'Карточка врача удалена, пока заполнялась форма. Изменения не сохранены.');
  }
  const { rest, revision, touched } = splitMeta(req.body);
  const submitted = formSnapshot(rest, DOCTOR_FORM_FIELDS);
  const checked = validateDoctorInput(rest);
  if (!checked.ok) {
    return res.status(400).render('item', itemModel(req, doctor, {
      doctorForm: submitted,
      doctorErrors: checked.errors,
      doctorRevision: revision,
    }));
  }
  try {
    store.replaceDoctor(doctorId, checked.values, revision);
  } catch (err) {
    if (!err || !err.expose || err.status >= 500) throw err;
    if (err.status === 404) {
      return renderGone(req, res, 'Карточка врача удалена, пока заполнялась форма. Изменения не сохранены.');
    }
    if (err.code === 'STALE_REVISION') {
      doctor = store.findDoctor(doctorId);
      if (!doctor) {
        return renderGone(req, res, 'Карточка врача удалена, пока заполнялась форма. Изменения не сохранены.');
      }
      return res.status(409).render('item', itemModel(req, doctor, {
        doctorForm: mergeForm(DOCTOR_FORM_FIELDS, touched, submitted, doctor),
        doctorErrors: ['Карточку уже сохранил другой администратор. Незатронутые поля обновлены, ваши правки оставлены. Проверьте их и сохраните ещё раз.'],
        doctorCode: 409,
      }));
    }
    return res.status(err.status).render('item', itemModel(req, doctor, {
      doctorForm: submitted,
      doctorErrors: [err.message, ...(Array.isArray(err.details) ? err.details : [])],
      doctorCode: err.status,
      doctorRevision: revision,
    }));
  }
  return res.redirect(303, `/item/${doctorId}?done=doctor-updated`);
}));

router.post('/item/:id/delete', requireAdmin, neverCrash((req, res) => {
  const doctorId = doctorIdFromParams(req);
  let result;
  try {
    result = store.removeDoctor(doctorId);
  } catch (err) {
    if (!err || err.status !== 409) throw err;
    const doctor = store.findDoctor(doctorId);
    if (!doctor) return renderGone(req, res, 'Карточка врача уже удалена другим пользователем.');
    return res.redirect(303, `/item/${doctor.id}?done=doctor-busy`);
  }
  if (result === 'missing') return renderGone(req, res, 'Карточка врача уже удалена другим пользователем.');
  return res.redirect(303, '/?done=doctor-deleted');
}));

function deleteChild({ find, remove, deleted, gone, goneText }) {
  return neverCrash((req, res) => {
    const childId = store.parseId(req.params.id);
    if (childId == null) {
      throw httpError(400, 'Идентификатор должен быть целым положительным числом без ведущих нулей.');
    }
    const fromForm = req.body && typeof req.body === 'object' ? store.parseId(req.body.doctorId) : null;
    const current = find(childId);
    const doctorId = current ? current.doctorId : fromForm;
    const result = remove(childId);
    const done = result === 'missing' ? gone : deleted;
    if (doctorId != null && store.findDoctor(doctorId)) {
      return res.redirect(303, `/item/${doctorId}?done=${done}`);
    }
    if (result === 'missing') return renderGone(req, res, goneText);
    return res.redirect(303, `/?done=${done}`);
  });
}

router.post('/reviews/:id/delete', requireAdmin, trimBody, deleteChild({
  find: (id) => store.findReview(id),
  remove: (id) => store.removeReview(id),
  deleted: 'review-deleted',
  gone: 'review-gone',
  goneText: 'Отзыв уже удалён, а карточки врача в каталоге больше нет.',
}));

router.post('/consultations/:id', requireAdmin, trimBody, neverCrash((req, res) => {
  const consultationId = store.parseId(req.params.id);
  if (consultationId == null) {
    throw httpError(400, 'Идентификатор должен быть целым положительным числом без ведущих нулей.');
  }
  let current = store.findConsultation(consultationId);
  const fromForm = req.body && typeof req.body === 'object' ? store.parseId(req.body.doctorId) : null;
  const doctor = store.findDoctor(current ? current.doctorId : fromForm);
  if (!current || !doctor) {
    return renderGone(req, res, 'Консультация удалена, пока заполнялась форма. Изменения не сохранены.');
  }
  const { rest, revision, touched } = splitMeta(req.body);
  const submitted = formSnapshot(rest, CONSULTATION_EDIT_FIELDS);
  const editModel = (form, errors, code) => itemModel(req, doctor, {
    consultationEdits: {
      [consultationId]: { form, errors, code: code || 400, revision },
    },
  });
  const checked = parseConsultationFields(
    { doctorId: doctor.id, ...rawFields(rest, CONSULTATION_EDIT_FIELDS) },
    'replace',
  );
  if (!checked.ok) {
    return res.status(400).render('item', editModel(submitted, checked.errors, 400));
  }
  const slotErrors = bookingErrors(checked.values, bookingWindow(), current);
  if (slotErrors.length) {
    return res.status(400).render('item', editModel(submitted, slotErrors, 400));
  }
  try {
    store.replaceConsultation(consultationId, checked.values, revision);
  } catch (err) {
    if (!err || !err.expose || err.status >= 500) throw err;
    if (err.status === 404 || err.code === 'STALE_REVISION') {
      current = store.findConsultation(consultationId);
      const freshDoctor = current ? store.findDoctor(current.doctorId) : null;
      if (!current || !freshDoctor) {
        return renderGone(req, res, 'Консультация удалена, пока заполнялась форма. Изменения не сохранены.');
      }
      if (err.code === 'STALE_REVISION') {
        return res.status(409).render('item', itemModel(req, freshDoctor, {
          consultationEdits: {
            [consultationId]: {
              form: mergeForm(CONSULTATION_EDIT_FIELDS, touched, submitted, current),
              errors: ['Консультацию уже сохранил другой администратор. Незатронутые поля обновлены, ваши правки оставлены. Проверьте их и сохраните ещё раз.'],
              code: 409,
            },
          },
        }));
      }
    }
    return res.status(err.status).render('item', editModel(
      submitted,
      [err.message, ...(Array.isArray(err.details) ? err.details : [])],
      err.status,
    ));
  }
  return res.redirect(303, `/item/${doctor.id}?done=consultation-updated`);
}));

router.post('/consultations/:id/delete', requireAdmin, trimBody, deleteChild({
  find: (id) => store.findConsultation(id),
  remove: (id) => store.removeConsultation(id),
  deleted: 'consultation-deleted',
  gone: 'consultation-gone',
  goneText: 'Консультация уже удалена, а карточки врача в каталоге больше нет.',
}));

router.get('/add', requireAdmin, neverCrash((req, res) => {
  res.render('add', {
    title: 'Новая карточка',
    form: {},
    errors: [],
    existingKeys: existingDoctorKeys(),
  });
}));

router.post('/add', requireAdmin, trimBody, neverCrash((req, res) => {
  const { errors, form } = store.addDoctor(req.body);
  if (errors.length) {
    return res.status(400).render('add', {
      title: 'Новая карточка',
      form: form || req.body,
      errors,
      existingKeys: existingDoctorKeys(),
    });
  }
  res.redirect('/');
}));

router.get('/login', neverCrash((req, res) => {
  const notices = [];
  if (req.query && (req.query.reason === 'auth' || req.query.reason === 'admin')) {
    notices.push({
      type: 'error',
      status: 401,
      text: 'Добавлять и изменять карточки может только администратор. Войдите как администратор.',
    });
  }
  res.locals.notices = notices;
  res.render('login', { title: 'Вход' });
}));

router.post('/login', neverCrash(login));
router.get('/logout', neverCrash(logout));

module.exports = router;
