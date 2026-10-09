# ПЗ3 (pz23): запуск и проверка

Нужны **два** процесса: API и Vite.

```bash
cd pz/MedConnect
git checkout pz23
npm install
npm run dev
```

В другом терминале:

```bash
cd client
npm install
npm run dev
```

Клиент: http://localhost:5173  
API: http://localhost:3000 (логи ещё и в `logs/app.txt`)

## Тема занятия

1. NavLink подсвечивает активный пункт.
2. `/catalog/:id` — `useParams`.
3. `/dashboard` закрыт `PrivateRoute` (localStorage `mc_user`).
4. `navigate` после логина; 404 на `*`.
5. Данные врачей с REST; после рестарта API карточки из `data/store.json`.

## Smoke

- Главная → каталог → карточка → назад.
- Смена `?sort=` в каталоге.
- Открыть `/dashboard` гостем → логин → кабинет.
- `/foo` → 404.

## Негатив

Таблица в `docs/ERRORS.md`.
