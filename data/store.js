/**
 * Временное хранилище врачей в памяти процесса.
 * Базы данных нет: массив живёт, пока запущен сервер.
 */

const {
  MAX_DOCTORS,
  parseDoctorId,
  formSnapshot,
  validateDoctorInput,
} = require('./validate');

const doctors = [
  {
    id: 1,
    fullName: 'Анна Ковалевская',
    specialty: 'Кардиолог',
    experienceYears: 12,
    pricePerHour: 80,
    rating: 4.8,
    about: 'Ведёт приём по результатам ЭКГ и суточного мониторирования. На консультации разбирает симптомы, а не только цифры в заключении.',
  },
  {
    id: 2,
    fullName: 'Павел Гриневич',
    specialty: 'Невролог',
    experienceYears: 9,
    pricePerHour: 70,
    rating: 4.6,
    about: 'Консультирует по головной боли, нарушению сна и боли в спине. Объясняет, когда достаточно режима, а когда нужно очное обследование.',
  },
  {
    id: 3,
    fullName: 'Мария Лебедева',
    specialty: 'Терапевт',
    experienceYears: 15,
    pricePerHour: 45,
    rating: 4.9,
    about: 'Помогает собрать разрозненные анализы в одну картину и решить, к какому узкому специалисту идти дальше.',
  },
  {
    id: 4,
    fullName: 'Игорь Савицкий',
    specialty: 'Дерматолог',
    experienceYears: 7,
    pricePerHour: 55,
    rating: 4.5,
    about: 'Смотрит фотографии высыпаний до видеозвонка и на консультации отделяет то, что можно вести онлайн, от очного осмотра.',
  },
];

let nextDoctorId = 5;

function cloneDoctor(doctor) {
  return { ...doctor };
}

function listDoctors() {
  return doctors.map(cloneDoctor);
}

function findDoctor(id) {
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
  const checked = validateDoctorInput(input);
  if (!checked.ok) {
    return {
      errors: checked.errors,
      fieldErrors: checked.fieldErrors,
      form: checked.values,
    };
  }

  if (doctors.length >= MAX_DOCTORS) {
    return {
      errors: [`В памяти сервера уже ${MAX_DOCTORS} карточек. Новые нельзя добавить, пока процесс не перезапустят.`],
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

  if (nextDoctorId > 999999999) {
    return {
      errors: ['Исчерпан диапазон идентификаторов. Перезапустите сервер.'],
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
  return { doctor: cloneDoctor(doctor), errors: [], fieldErrors: {}, form: formSnapshot(doctor) };
}

module.exports = { listDoctors, findDoctor, addDoctor, parseDoctorId };
