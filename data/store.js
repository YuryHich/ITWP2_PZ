/**
 * Временное хранилище врачей в памяти процесса.
 * Базы данных нет: массив живёт, пока запущен сервер.
 */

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

function listDoctors() {
  return doctors;
}

function findDoctor(id) {
  return doctors.find((doctor) => doctor.id === Number(id)) || null;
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

  const doctor = {
    id: nextDoctorId,
    fullName,
    specialty,
    experienceYears,
    pricePerHour,
    rating: 0,
    about: about || 'Карточка добавлена через форму на сайте.',
  };
  nextDoctorId += 1;
  doctors.push(doctor);
  return { doctor, errors: [] };
}

module.exports = { listDoctors, findDoctor, addDoctor };
