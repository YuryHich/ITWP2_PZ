/**
 * Временное хранилище трёх ресурсов: врачи, консультации, отзывы.
 * Массивы живут в памяти процесса и общие для страниц EJS и REST API.
 */

const doctors = [
  {
    id: 1,
    fullName: 'Анна Ковалевская',
    specialty: 'Кардиолог',
    experienceYears: 12,
    pricePerHour: 80,
    rating: 0,
    about: 'Ведёт приём по результатам ЭКГ и суточного мониторирования. На консультации разбирает симптомы, а не только цифры в заключении.',
  },
  {
    id: 2,
    fullName: 'Павел Гриневич',
    specialty: 'Невролог',
    experienceYears: 9,
    pricePerHour: 70,
    rating: 0,
    about: 'Консультирует по головной боли, нарушению сна и боли в спине. Объясняет, когда достаточно режима, а когда нужно очное обследование.',
  },
  {
    id: 3,
    fullName: 'Мария Лебедева',
    specialty: 'Терапевт',
    experienceYears: 15,
    pricePerHour: 45,
    rating: 0,
    about: 'Помогает собрать разрозненные анализы в одну картину и решить, к какому узкому специалисту идти дальше.',
  },
  {
    id: 4,
    fullName: 'Игорь Савицкий',
    specialty: 'Дерматолог',
    experienceYears: 7,
    pricePerHour: 55,
    rating: 0,
    about: 'Смотрит фотографии высыпаний до видеозвонка и на консультации отделяет то, что можно вести онлайн, от очного осмотра.',
  },
];

const consultations = [
  {
    id: 1,
    doctorId: 1,
    patientName: 'Иван Петров',
    date: '2026-10-12',
    startTime: '09:00',
    endTime: '10:00',
    format: 'video',
    status: 'scheduled',
    price: 80,
  },
  {
    id: 2,
    doctorId: 2,
    patientName: 'Ольга Климова',
    date: '2026-10-13',
    startTime: '11:00',
    endTime: '11:30',
    format: 'chat',
    status: 'scheduled',
    price: 35,
  },
  {
    id: 3,
    doctorId: 1,
    patientName: 'Сергей Новик',
    date: '2026-09-02',
    startTime: '15:00',
    endTime: '15:40',
    format: 'video',
    status: 'completed',
    price: 53,
  },
];

const reviews = [
  { id: 1, doctorId: 1, author: 'Иван Петров', rating: 5, comment: 'Спокойно объяснила, что значит каждое отклонение на ЭКГ.' },
  { id: 2, doctorId: 1, author: 'Светлана Орлова', rating: 4, comment: 'По делу и без спешки, хотя слот был всего час.' },
  { id: 3, doctorId: 2, author: 'Олег Брин', rating: 4, comment: 'Дал понятный режим сна, без лишних назначений.' },
  { id: 4, doctorId: 2, author: 'Ольга Климова', rating: 5, comment: 'После чата стало ясно, с чего начать обследование.' },
  { id: 5, doctorId: 3, author: 'Марина Жук', rating: 5, comment: 'Помогла понять, какие анализы сдавать, а какие можно не трогать.' },
  { id: 6, doctorId: 3, author: 'Денис Крук', rating: 5, comment: 'Собрала три разных заключения в один план.' },
  { id: 7, doctorId: 4, author: 'Алина Верба', rating: 4, comment: 'По фото сразу сказал, что онлайн этого мало, и объяснил почему.' },
];

const nextId = { doctors: 5, consultations: 4, reviews: 8 };

function paginate(items, query, sortFields) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 10));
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
  return doctors.find((doctor) => doctor.id === Number(id)) || null;
}

function listDoctors() {
  return doctors;
}

function queryDoctors(query) {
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

function insertDoctor(fields) {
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
  return doctor;
}

function replaceDoctor(id, fields) {
  const doctor = findDoctor(id);
  doctor.fullName = fields.fullName;
  doctor.specialty = fields.specialty;
  doctor.experienceYears = fields.experienceYears;
  doctor.pricePerHour = fields.pricePerHour;
  doctor.about = fields.about || '';
  if (fields.rating != null) doctor.rating = fields.rating;
  return doctor;
}

function patchDoctor(id, fields) {
  const doctor = findDoctor(id);
  Object.assign(doctor, fields);
  return doctor;
}

function removeDoctor(id) {
  const index = doctors.findIndex((doctor) => doctor.id === Number(id));
  if (index === -1) return 'missing';
  const doctorId = doctors[index].id;
  const busy = consultations.some((item) => item.doctorId === doctorId)
    || reviews.some((item) => item.doctorId === doctorId);
  if (busy) {
    const error = new Error('Нельзя удалить врача, пока к нему привязаны консультации или отзывы');
    error.status = 409;
    throw error;
  }
  doctors.splice(index, 1);
  return 'deleted';
}

function addDoctor(input) {
  const errors = [];
  const fullName = String(input.fullName || '').trim();
  const specialty = String(input.specialty || '').trim();
  const about = String(input.about || '').trim();
  const experienceYears = Number(input.experienceYears);
  const pricePerHour = Number(input.pricePerHour);

  if (!fullName) errors.push('Укажите ФИО врача');
  if (!specialty) errors.push('Укажите специализацию');
  if (!Number.isFinite(experienceYears) || experienceYears < 0) {
    errors.push('Стаж должен быть неотрицательным числом');
  }
  if (!Number.isFinite(pricePerHour) || pricePerHour < 0) {
    errors.push('Стоимость часа должна быть неотрицательным числом');
  }
  if (errors.length) return { errors };

  const doctor = insertDoctor({ fullName, specialty, about, experienceYears, pricePerHour });
  return { doctor, errors: [] };
}

function findConsultation(id) {
  return consultations.find((item) => item.id === Number(id)) || null;
}

function consultationsOf(doctorId) {
  return consultations.filter((item) => item.doctorId === Number(doctorId));
}

function queryConsultations(query) {
  let items = [...consultations];
  if (query.doctorId) items = items.filter((item) => item.doctorId === Number(query.doctorId));
  if (query.status) items = items.filter((item) => item.status === query.status);
  if (query.q) {
    const needle = String(query.q).toLowerCase();
    items = items.filter((item) => item.patientName.toLowerCase().includes(needle));
  }
  return paginate(items, query, ['id', 'date', 'price', 'patientName']);
}

function insertConsultation(fields) {
  const item = { id: nextId.consultations, status: 'scheduled', ...fields };
  nextId.consultations += 1;
  consultations.push(item);
  return item;
}

function replaceConsultation(id, fields) {
  const item = findConsultation(id);
  Object.assign(item, fields, { id: item.id });
  return item;
}

function patchConsultation(id, fields) {
  return replaceConsultation(id, fields);
}

function removeConsultation(id) {
  const index = consultations.findIndex((item) => item.id === Number(id));
  if (index === -1) return 'missing';
  consultations.splice(index, 1);
  return 'deleted';
}

function cancelConsultation(id) {
  const item = findConsultation(id);
  if (!item) return null;
  item.status = 'cancelled';
  return item;
}

function findReview(id) {
  return reviews.find((item) => item.id === Number(id)) || null;
}

function reviewsOf(doctorId) {
  return reviews.filter((item) => item.doctorId === Number(doctorId));
}

function refreshRating(doctorId) {
  const doctor = findDoctor(doctorId);
  if (!doctor) return;
  const list = reviewsOf(doctorId);
  if (!list.length) {
    doctor.rating = 0;
    return;
  }
  const average = list.reduce((sum, item) => sum + item.rating, 0) / list.length;
  doctor.rating = Math.round(average * 10) / 10;
}

function queryReviews(query) {
  let items = [...reviews];
  if (query.doctorId) items = items.filter((item) => item.doctorId === Number(query.doctorId));
  return paginate(items, query, ['id', 'rating', 'author']);
}

function insertReview(fields) {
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
  return item;
}

function patchReview(id, fields) {
  return replaceReview(id, fields);
}

function removeReview(id) {
  const index = reviews.findIndex((item) => item.id === Number(id));
  if (index === -1) return 'missing';
  const doctorId = reviews[index].doctorId;
  reviews.splice(index, 1);
  refreshRating(doctorId);
  return 'deleted';
}

for (const doctor of doctors) refreshRating(doctor.id);

module.exports = {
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
