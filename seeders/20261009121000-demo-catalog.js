'use strict';

const now = new Date();

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('Doctors', [
      { fullName: 'Анна Ковалевская', specialty: 'Кардиолог', experienceYears: 12, pricePerHour: 80, rating: 4.7, about: 'Ведёт приём по результатам ЭКГ и суточного мониторирования. На консультации разбирает симптомы, а не только цифры в заключении.', createdAt: now, updatedAt: now },
      { fullName: 'Павел Гриневич', specialty: 'Невролог', experienceYears: 9, pricePerHour: 70, rating: 4.7, about: 'Консультирует по головной боли, нарушению сна и боли в спине. Объясняет, когда достаточно режима, а когда нужно очное обследование.', createdAt: now, updatedAt: now },
      { fullName: 'Мария Лебедева', specialty: 'Терапевт', experienceYears: 15, pricePerHour: 45, rating: 5.0, about: 'Помогает собрать разрозненные анализы в одну картину и решить, к какому узкому специалисту идти дальше.', createdAt: now, updatedAt: now },
      { fullName: 'Игорь Савицкий', specialty: 'Дерматолог', experienceYears: 7, pricePerHour: 55, rating: 4.0, about: 'Смотрит фотографии высыпаний до видеозвонка и на консультации отделяет то, что можно вести онлайн, от очного осмотра.', createdAt: now, updatedAt: now },
    ]);
    await queryInterface.bulkInsert('Consultations', [
      { doctorId: 1, patientName: 'Иван Петров', date: '2026-10-12', startTime: '09:00', endTime: '10:00', format: 'video', status: 'scheduled', price: 80, createdAt: now, updatedAt: now },
      { doctorId: 2, patientName: 'Ольга Климова', date: '2026-10-13', startTime: '11:00', endTime: '11:30', format: 'chat', status: 'scheduled', price: 35, createdAt: now, updatedAt: now },
      { doctorId: 1, patientName: 'Сергей Новик', date: '2026-09-02', startTime: '15:00', endTime: '15:40', format: 'video', status: 'completed', price: 53, createdAt: now, updatedAt: now },
    ]);
    await queryInterface.bulkInsert('Reviews', [
      { doctorId: 1, author: 'Иван Петров', rating: 5, comment: 'Спокойно объяснила, что значит каждое отклонение на ЭКГ.', createdAt: now, updatedAt: now },
      { doctorId: 1, author: 'Светлана Орлова', rating: 4, comment: 'По делу и без спешки, хотя слот был всего час.', createdAt: now, updatedAt: now },
      { doctorId: 2, author: 'Олег Брин', rating: 4, comment: 'Дал понятный режим сна, без лишних назначений.', createdAt: now, updatedAt: now },
      { doctorId: 2, author: 'Ольга Климова', rating: 5, comment: 'После чата стало ясно, с чего начать обследование.', createdAt: now, updatedAt: now },
      { doctorId: 3, author: 'Марина Жук', rating: 5, comment: 'Помогла понять, какие анализы сдавать, а какие можно не трогать.', createdAt: now, updatedAt: now },
      { doctorId: 3, author: 'Денис Крук', rating: 5, comment: 'Собрала три разных заключения в один план.', createdAt: now, updatedAt: now },
      { doctorId: 4, author: 'Алина Верба', rating: 4, comment: 'По фото сразу сказал, что онлайн этого мало, и объяснил почему.', createdAt: now, updatedAt: now },
    ]);
  },
  async down(queryInterface) {
    await queryInterface.bulkDelete('Reviews', null, {});
    await queryInterface.bulkDelete('Consultations', null, {});
    await queryInterface.bulkDelete('Doctors', null, {});
  },
};
