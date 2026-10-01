# MedConnect API

Базовый адрес: `http://localhost:3000`. Тело запросов — JSON (`Content-Type: application/json`). Интерактивная схема: `http://localhost:3000/api-docs`.

Успешный ответ с телом: `{ "data": ... }`. Список дополнительно содержит `meta`: `page`, `limit`, `total`.

Ошибка всегда в одном виде:

```json
{ "error": { "status": 400, "message": "Некорректные данные", "details": ["fullName: обязательная непустая строка"] } }
```

| Код | Когда |
|-----|--------|
| 200 | Успешное чтение или изменение |
| 201 | Ресурс создан, заголовок `Location` указывает на него |
| 204 | Успешное удаление, тела нет |
| 400 | Нет обязательного поля, неверный тип или пустой PATCH |
| 404 | Нет ресурса или маршрута |
| 409 | Врача нельзя удалить, пока есть его консультации или отзывы |
| 500 | Непредвиденная ошибка сервера |

Общие параметры списков: `page` (с 1), `limit` (1–50, по умолчанию 10), `sort`, `order` (`asc` или `desc`).

## Врачи `/api/doctors`

Рейтинг не передаётся клиентом: он пересчитывается по отзывам.

| Метод | URL | Тело | Ответ |
|-------|-----|------|--------|
| GET | `/api/doctors` | — | 200, страница карточек |
| GET | `/api/doctors/{id}` | — | 200 карточка или 404 |
| POST | `/api/doctors` | поля ниже | 201 |
| PUT | `/api/doctors/{id}` | те же обязательные поля | 200 или 404 |
| PATCH | `/api/doctors/{id}` | любое подмножество полей | 200, 400, 404 |
| DELETE | `/api/doctors/{id}` | — | 204, 404 или 409 |
| GET | `/api/doctors/{id}/consultations` | — | 200 список консультаций врача |
| GET | `/api/doctors/{id}/reviews` | — | 200 список отзывов врача |

Фильтры списка: `specialty` (точное совпадение без учёта регистра), `q` (подстрока в имени или специализации). Сортировка: `id`, `fullName`, `pricePerHour`, `rating`, `experienceYears`.

Пример создания:

```json
{
  "fullName": "Елена Мороз",
  "specialty": "Эндокринолог",
  "experienceYears": 6,
  "pricePerHour": 60,
  "about": "Разбирает анализы щитовидной железы."
}
```

Обязательны `fullName`, `specialty`, `experienceYears` (целое ≥ 0), `pricePerHour` (число ≥ 0). `about` необязателен.

Пример фильтра: `GET /api/doctors?specialty=Кардиолог&sort=pricePerHour&order=asc&page=1&limit=10`.

## Консультации `/api/consultations`

| Метод | URL | Тело | Ответ |
|-------|-----|------|--------|
| GET | `/api/consultations` | — | 200 |
| GET | `/api/consultations/{id}` | — | 200 или 404 |
| POST | `/api/consultations` | поля ниже | 201 |
| PUT | `/api/consultations/{id}` | полная замена, включая `status` | 200 или 404 |
| PATCH | `/api/consultations/{id}` | любое подмножество | 200, 400, 404 |
| DELETE | `/api/consultations/{id}` | — | 204 или 404 |
| POST | `/api/consultations/{id}/cancel` | пустое | 200, статус становится `cancelled` |

Фильтры: `doctorId`, `status` (`scheduled`, `completed`, `cancelled`), `q` (имя пациента). Сортировка: `id`, `date`, `price`, `patientName`.

Пример создания:

```json
{
  "doctorId": 1,
  "patientName": "Иван Петров",
  "date": "2026-10-20",
  "startTime": "14:00",
  "endTime": "14:30",
  "format": "video",
  "price": 40
}
```

`format` — `chat` или `video`. Время окончания должно быть позже начала. Если `status` не передан при создании, ставится `scheduled`. Повторная отмена не меняет уже отменённую запись и снова отвечает 200.

Пример поиска: `GET /api/consultations?doctorId=1&status=scheduled&sort=date&order=desc`.

## Отзывы `/api/reviews`

После создания, изменения и удаления отзыва сервер заново считает `rating` врача.

| Метод | URL | Тело | Ответ |
|-------|-----|------|--------|
| GET | `/api/reviews` | — | 200 |
| GET | `/api/reviews/{id}` | — | 200 или 404 |
| POST | `/api/reviews` | поля ниже | 201 |
| PUT | `/api/reviews/{id}` | полная замена | 200 или 404 |
| PATCH | `/api/reviews/{id}` | любое подмножество | 200, 400, 404 |
| DELETE | `/api/reviews/{id}` | — | 204 или 404 |

Фильтр: `doctorId`. Сортировка: `id`, `rating`, `author`.

Пример создания:

```json
{
  "doctorId": 1,
  "author": "Иван Петров",
  "rating": 5,
  "comment": "Понятно объяснила результаты ЭКГ."
}
```

`rating` — целое от 1 до 5. `doctorId` должен указывать на существующего врача.

Пример: `GET /api/reviews?doctorId=1&sort=rating&order=desc`.

## Корень API

`GET /api` возвращает ссылки на три коллекции и на документацию. Это ориентир по ресурсам, а не замена описанных выше операций.
