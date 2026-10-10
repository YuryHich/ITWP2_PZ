# ПЗ4 (pz24): запуск и проверка

Нужны Docker (PostgreSQL + pgAdmin), API и Vite.

```bash
cd pz/MedConnect
git checkout pz24
copy .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Второй терминал:

```bash
cd client
npm install
npm run dev
```

Клиент: http://localhost:5173  
API: http://localhost:3000  
Swagger: http://localhost:5173/api-docs  
pgAdmin: http://localhost:5051 (admin@medconnect.by / medconnect). Хост сервера БД из pgAdmin — `postgres`, порт 5432 внутри сети compose; с хоста Windows — `localhost:5433`, база `medconnect_pz`, пользователь `medconnect`.

## Тема занятия

1. Prop drilling: дерево в кабинете, имя доходит до UserAvatar через пропсы.
2. PreferencesContext — тема и язык, localStorage `mc_prefs` (не база).
3. AppointmentsContext шлёт POST/PATCH/DELETE на `/api/appointments`, строки лежат в таблице Appointments.
4. Каталог, консультации и отзывы — таблицы Doctors, Consultations, Reviews.
5. Лимиты часов — config/validation.txt.

## Smoke

- Тема и язык меняются без обращения к БД.
- «Записаться» в каталоге, часы в кабинете, F5 — запись на месте (Postgres).
- pgAdmin показывает таблицу Appointments.
- Выйти — кабинет закрыт (localStorage пользователя).
- Войти, открыть «Новая карточка», создать врача — карточка в каталоге (Postgres).
- Пункт «API» открывает Swagger.
