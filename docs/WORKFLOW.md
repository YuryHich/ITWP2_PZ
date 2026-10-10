# ПЗ3 (pz23): запуск и проверка

Нужны **два** процесса: API (как на ПЗ2) и Vite.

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
API: http://localhost:3000  
Swagger: http://localhost:5173/api-docs (прокси) или http://localhost:3000/api-docs  
Логи: консоль и `logs/app.txt`.

## Тема занятия

1. NavLink подсвечивает активный пункт. Страницы: главная, каталог, карточка, о проекте, вход, кабинет, новая карточка, 404.
2. `/catalog/:id` — `useParams`.
3. `/dashboard` и `/add` закрыты `PrivateRoute` (localStorage `mc_user`). Вход ставит cookie `mc_auth` через `GET /api/session`.
4. `navigate` после логина; 404 на `*`.
5. Данные и POST врача идут в REST ПЗ2; после рестарта API карточки из `data/store.json`.

## Smoke

- Главная → каталог → карточка → назад.
- Смена `?sort=` в каталоге.
- Открыть `/dashboard` гостем → логин → кабинет.
- Войти, открыть `/add`, создать врача, карточка появляется в каталоге.
- `/foo` → 404.
- Ссылка «API» открывает Swagger.

## Негатив

Таблица в `docs/ERRORS.md`.
