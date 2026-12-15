/** Описание REST API для Swagger UI (GET /api-docs). */
module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'MedConnect API',
    version: '1.0.0',
    description: 'Врачи, консультации и отзывы платформы онлайн-консультаций. Данные сохраняются в файл data/store.json. Каталог читается без входа. Пациент входит почтой и паролем: в users.json лежат открытая почта и хэш пары почта и пароль, в cookie — сессионный токен. Врач (cookie mc_auth=doctor) оставляет отзыв и записывает консультацию. Добавление, изменение и удаление доступны администратору (cookie mc_auth=admin). PUT и PATCH требуют revision — номер версии записи. Если номер устарел, ответ 409 и запись не затирается.',
  },
  servers: [{ url: 'http://localhost:3000' }],
  tags: [
    { name: 'doctors', description: 'Карточки врачей' },
    { name: 'consultations', description: 'Записи на консультацию' },
    { name: 'reviews', description: 'Отзывы пациентов' },
  ],
  paths: {
    '/api/doctors': {
      get: {
        tags: ['doctors'],
        summary: 'Список врачей',
        parameters: [
          { name: 'specialty', in: 'query', schema: { type: 'string' }, example: 'Кардиолог' },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Поиск по имени и специализации' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['id', 'fullName', 'pricePerHour', 'rating', 'experienceYears'] } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { 200: { description: 'Страница списка', content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorPage' } } } } },
      },
      post: {
        tags: ['doctors'],
        summary: 'Создать карточку врача',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorWrite' } } } },
        responses: {
          201: { description: 'Создано' },
          400: { description: 'Некорректные данные', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          409: { description: 'Врач с такими ФИО и специализацией уже есть' },
        },
      },
    },
    '/api/doctors/{id}': {
      get: { tags: ['doctors'], summary: 'Карточка врача', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Найден' }, 404: { description: 'Не найден' } } },
      put: { tags: ['doctors'], summary: 'Полностью заменить карточку', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorWrite' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найден' }, 409: { description: 'Дубликат ФИО и специализации или устаревший revision' } } },
      patch: { tags: ['doctors'], summary: 'Изменить отдельные поля', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/DoctorPatch' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найден' }, 409: { description: 'Дубликат ФИО и специализации или устаревший revision' } } },
      delete: { tags: ['doctors'], summary: 'Удалить врача', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 204: { description: 'Удалено' }, 404: { description: 'Не найден' }, 409: { description: 'Есть связанные консультации или отзывы' } } },
    },
    '/api/doctors/{id}/consultations': {
      get: { tags: ['doctors'], summary: 'Консультации врача', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Список' }, 404: { description: 'Врач не найден' } } },
    },
    '/api/doctors/{id}/reviews': {
      get: { tags: ['doctors'], summary: 'Отзывы о враче', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Список' }, 404: { description: 'Врач не найден' } } },
    },
    '/api/consultations': {
      get: {
        tags: ['consultations'],
        summary: 'Список консультаций',
        parameters: [
          { name: 'doctorId', in: 'query', schema: { type: 'integer' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['scheduled', 'completed', 'cancelled'] } },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Поиск по имени пациента' },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['id', 'date', 'price', 'patientName'] } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { 200: { description: 'Страница списка' } },
      },
      post: { tags: ['consultations'], summary: 'Создать консультацию', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ConsultationWrite' } } } }, responses: { 201: { description: 'Создано' }, 400: { description: 'Некорректные данные' }, 409: { description: 'У врача уже есть консультация в этом интервале' } } },
    },
    '/api/consultations/{id}': {
      get: { tags: ['consultations'], summary: 'Консультация', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Найдена' }, 404: { description: 'Не найдена' } } },
      put: { tags: ['consultations'], summary: 'Полностью заменить консультацию', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ConsultationReplace' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найдена' }, 409: { description: 'Занятый интервал или устаревший revision' } } },
      patch: { tags: ['consultations'], summary: 'Изменить отдельные поля', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ConsultationPatch' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найдена' }, 409: { description: 'Занятый интервал или устаревший revision' } } },
      delete: { tags: ['consultations'], summary: 'Удалить консультацию', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 204: { description: 'Удалено' }, 404: { description: 'Не найдена' } } },
    },
    '/api/consultations/{id}/cancel': {
      post: { tags: ['consultations'], summary: 'Отменить консультацию', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Статус cancelled. Повторный вызов безопасен' }, 404: { description: 'Не найдена' } } },
    },
    '/api/reviews': {
      get: {
        tags: ['reviews'],
        summary: 'Список отзывов',
        parameters: [
          { name: 'doctorId', in: 'query', schema: { type: 'integer' } },
          { name: 'page', in: 'query', schema: { type: 'integer' } },
          { name: 'limit', in: 'query', schema: { type: 'integer' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['id', 'rating', 'author'] } },
          { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
        ],
        responses: { 200: { description: 'Страница списка' } },
      },
      post: { tags: ['reviews'], summary: 'Создать отзыв', requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ReviewWrite' } } } }, responses: { 201: { description: 'Создано. Рейтинг врача пересчитан' }, 400: { description: 'Некорректные данные' } } },
    },
    '/api/reviews/{id}': {
      get: { tags: ['reviews'], summary: 'Отзыв', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 200: { description: 'Найден' }, 404: { description: 'Не найден' } } },
      put: { tags: ['reviews'], summary: 'Полностью заменить отзыв', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ReviewWrite' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найден' }, 409: { description: 'Устаревший revision' } } },
      patch: { tags: ['reviews'], summary: 'Изменить отдельные поля', parameters: [{ $ref: '#/components/parameters/id' }], requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ReviewPatch' } } } }, responses: { 200: { description: 'Обновлено' }, 400: { description: 'Некорректные данные или нет revision' }, 401: { description: 'Нет входа' }, 403: { description: 'Только администратор' }, 404: { description: 'Не найден' }, 409: { description: 'Устаревший revision' } } },
      delete: { tags: ['reviews'], summary: 'Удалить отзыв', parameters: [{ $ref: '#/components/parameters/id' }], responses: { 204: { description: 'Удалено' }, 404: { description: 'Не найден' } } },
    },
  },
  components: {
    parameters: {
      id: { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              status: { type: 'integer' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'string' } },
            },
          },
        },
      },
      Doctor: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          fullName: { type: 'string' },
          specialty: { type: 'string' },
          experienceYears: { type: 'integer' },
          pricePerHour: { type: 'number' },
          rating: { type: 'number', description: 'Средняя оценка по отзывам' },
          about: { type: 'string' },
          revision: { type: 'integer', description: 'Номер версии. Каждое сохранение увеличивает его на 1.' },
        },
      },
      DoctorWrite: {
        type: 'object',
        required: ['fullName', 'specialty', 'experienceYears', 'pricePerHour'],
        properties: {
          fullName: { type: 'string', example: 'Елена Мороз' },
          specialty: { type: 'string', example: 'Эндокринолог' },
          experienceYears: { type: 'integer', example: 6 },
          pricePerHour: { type: 'number', example: 60 },
          about: { type: 'string' },
          revision: { type: 'integer', description: 'Обязателен для PUT. При создании не нужен.' },
        },
      },
      DoctorPatch: {
        type: 'object',
        properties: {
          fullName: { type: 'string' },
          specialty: { type: 'string' },
          experienceYears: { type: 'integer' },
          pricePerHour: { type: 'number' },
          about: { type: 'string' },
          revision: { type: 'integer', description: 'Обязателен. Текущий номер версии записи.' },
        },
      },
      DoctorPage: {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: '#/components/schemas/Doctor' } },
          meta: { type: 'object', properties: { page: { type: 'integer' }, limit: { type: 'integer' }, total: { type: 'integer' } } },
        },
      },
      ConsultationWrite: {
        type: 'object',
        required: ['doctorId', 'patientName', 'date', 'startTime', 'endTime', 'format', 'price'],
        properties: {
          doctorId: { type: 'integer', example: 1 },
          patientName: { type: 'string', example: 'Иван Петров' },
          date: { type: 'string', example: '2026-10-20' },
          startTime: { type: 'string', example: '14:00' },
          endTime: { type: 'string', example: '14:30' },
          format: { type: 'string', enum: ['chat', 'video'] },
          price: { type: 'number', example: 40 },
          status: { type: 'string', enum: ['scheduled', 'completed', 'cancelled'] },
          revision: { type: 'integer', description: 'Обязателен для PUT. При создании не нужен.' },
        },
      },
      ConsultationReplace: {
        allOf: [
          { $ref: '#/components/schemas/ConsultationWrite' },
          { type: 'object', required: ['status'] },
        ],
      },
      ConsultationPatch: {
        type: 'object',
        properties: {
          doctorId: { type: 'integer' },
          patientName: { type: 'string' },
          date: { type: 'string' },
          startTime: { type: 'string' },
          endTime: { type: 'string' },
          format: { type: 'string', enum: ['chat', 'video'] },
          price: { type: 'number' },
          status: { type: 'string', enum: ['scheduled', 'completed', 'cancelled'] },
          revision: { type: 'integer', description: 'Обязателен. Текущий номер версии записи.' },
        },
      },
      ReviewWrite: {
        type: 'object',
        required: ['doctorId', 'author', 'rating', 'comment'],
        properties: {
          doctorId: { type: 'integer', example: 1 },
          author: { type: 'string', example: 'Иван Петров' },
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          comment: { type: 'string', example: 'Понятно объяснила результаты.' },
          revision: { type: 'integer', description: 'Обязателен для PUT. При создании не нужен.' },
        },
      },
      ReviewPatch: {
        type: 'object',
        properties: {
          doctorId: { type: 'integer' },
          author: { type: 'string' },
          rating: { type: 'integer', minimum: 1, maximum: 5 },
          comment: { type: 'string' },
          revision: { type: 'integer', description: 'Обязателен. Текущий номер версии записи.' },
        },
      },
    },
  },
};
