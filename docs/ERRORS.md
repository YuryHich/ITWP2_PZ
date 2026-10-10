# ПЗ2 (pz22): ошибки и как их вызвать

API отвечает JSON `{ "error": { "status", "code", "message", "details?" } }`. Страницы EJS — HTML и модалка `#app-modal` на форме `/add`.

Перед записывающими запросами API выполните `GET http://localhost:3000/?auth=1` (cookie `mc_auth=1`). Коллекция: `postman/MedConnect-pz22.postman_collection.json`.

| Код | Когда | Что видно | Как вызвать |
|-----|--------|-----------|-------------|
| 400 | Битый JSON | `error.message` про JSON | POST `/api/doctors` тело `{` |
| 400 | Валидация врача | `details` по полям | POST врача без `fullName` или со стажем `-1` |
| 400 | Длинное поле | details с лимитом из TXT | `fullName` длиннее `MAX_FULL_NAME` |
| 400 | Некорректный id | «целое положительное число» | GET `/api/doctors/abc` или `/item/01` |
| 400 | Плохой query | page/order/sort | GET `/api/doctors?page=-1&order=sideways` |
| 400 | Пустой PATCH | «Нет полей для обновления» | PATCH `/api/doctors/1` тело `{}` |
| 400 | Форма `/add` | модалка «Карточка не принята» | Войти, отправить пустую форму |
| 401 | POST API без cookie | unauthorized | POST `/api/doctors` в приватном окне |
| 401 | POST `/add` гостем | страница ошибки | Выйти и POST `/add` |
| 302 | GET `/add` гостем | редирект `/login?reason=auth` | Открыть `/add` без входа |
| 404 | Нет маршрута | HTML 404 или JSON «Маршрут не найден» | `/nope`, `/api/nope` |
| 404 | Нет ресурса | «Врач/консультация/отзыв не найден» | GET `/api/doctors/999999` |
| 409 | Дубликат врача | те же ФИО и специализация | POST `/api/doctors` с карточкой, которая уже есть |
| 409 | Слот консультации занят | тот же врач, дата и пересечение времени | POST `/api/consultations` на уже занятый интервал врача |
| 409 | Удаление врача со связями | нельзя удалить, пока есть отзывы/слоты | DELETE `/api/doctors/1` |
| 413 | Слишком большое тело | payload too large | JSON с огромным `about` |
| 429 | Частые POST/PUT/PATCH/DELETE | too many requests | Спам POST `/api/doctors` |
| 500 | Демо | страница 500 | GET `/cause-error` |

Клиент React (`http://localhost:5173`): вход пишет `localStorage` и ставит cookie через `GET /api/session`. Форма `/add` шлёт `POST /api/doctors`. Гость на `/add` и `/dashboard` уходит на `/login`.

Лимиты меняются в `config/validation.txt` без правки кода.
