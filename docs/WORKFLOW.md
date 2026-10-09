# ПЗ4 (pz24): запуск и проверка

```bash
cd pz/MedConnect
git checkout pz24
npm install
npm run dev
```

Второй терминал:

```bash
cd client
npm install
npm run dev
```

http://localhost:5173 и API http://localhost:3000. Логи: `logs/app.txt`.

## Тема занятия

1. Prop drilling: дерево в кабинете, имя доходит до `UserAvatar` через пропсы.
2. `PreferencesContext` — тема и язык, `localStorage` `mc_prefs`.
3. `AppointmentsContext` + `useReducer` — записи, `mc_appointments`.
4. Часы записи читаются из `config/validation.txt` (не хардкод 1…8 в смысле лимита).

## Smoke

- Переключить тему и язык — шапка и кабинет меняются.
- В каталоге «Записаться», в кабинете поменять часы, сумма пересчиталась.
- Обновить страницу — записи на месте.
- Выйти — кабинет снова закрыт.

## Негатив

`docs/ERRORS.md`.
