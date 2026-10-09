# ПЗ2 (pz22): запуск и проверка

## Запуск

```bash
cd pz/MedConnect
git checkout pz22
npm install
npm run dev
```

Сайт: http://localhost:3000  
Swagger: http://localhost:3000/api-docs  
Логи: консоль и `logs/app.txt`.

## Тема занятия

1. Три ресурса: врачи, консультации, отзывы — CRUD + cancel + вложенные списки.
2. Коды 200/201/204/400/401/404/409.
3. Документация Swagger и `API.md`.
4. Postman: Import → `postman/MedConnect-pz22.postman_collection.json`. Сначала запрос «Войти».

## Smoke

- GET `/api/doctors`, GET `/api/doctors/1`, фильтр `?specialty=Терапевт`.
- После входа: POST врача, PATCH цены, POST отзыва, рейтинг врача пересчитался.
- DELETE врача `1` → 409.
- Перезапуск сервера: созданная запись на месте (`data/store.json`).

## Негатив

См. `docs/ERRORS.md`. Минимум 5 скринов Postman разных операций — как в ТЗ ПЗ2.
