import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLimits, sendJson } from '../api';
import { useErrorModal } from '../components/ErrorModal';

const NAME_RE = /^[A-Za-zА-Яа-яЁёІіЎў'’.\-]+(?:\s+[A-Za-zА-Яа-яЁёІіЎў'’.\-]+){1,4}$/;
const SPECIALTY_RE = /^[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]+$/;
const INTEGER_RE = /^(0|[1-9]\d*)$/;
const PRICE_RE = /^(0|[1-9]\d*)(?:[.,]\d{1,2})?$/;
const HTML_META_RE = /[<>]/;
const URL_RE = /https?:\/\/|www\./i;

const DEFAULTS = {
  MAX_FULL_NAME: 120,
  MAX_SPECIALTY: 80,
  MAX_ABOUT: 2000,
  MIN_EXPERIENCE: 0,
  MAX_EXPERIENCE: 70,
  MIN_PRICE: 0,
  MAX_PRICE: 10000,
};

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function letterCount(value) {
  return (value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g) || []).length;
}

function validateDoctor(form, limits) {
  const errors = [];
  const fullName = collapseSpaces(form.fullName);
  const specialty = collapseSpaces(form.specialty);
  const experience = String(form.experienceYears || '').trim();
  const price = String(form.pricePerHour || '').trim();
  const about = String(form.about || '').trim();

  if (!fullName) errors.push('Укажите ФИО врача');
  else if (fullName.length > limits.MAX_FULL_NAME) errors.push(`ФИО не длиннее ${limits.MAX_FULL_NAME} символов`);
  else if (HTML_META_RE.test(fullName) || URL_RE.test(fullName)) errors.push('ФИО содержит недопустимые символы');
  else if (letterCount(fullName) < 3 || !NAME_RE.test(fullName)) {
    errors.push('ФИО: имя и фамилия буквами, можно отчество, дефис, точку и апостроф');
  }

  if (!specialty) errors.push('Укажите специализацию');
  else if (specialty.length > limits.MAX_SPECIALTY) errors.push(`Специализация не длиннее ${limits.MAX_SPECIALTY} символов`);
  else if (HTML_META_RE.test(specialty) || URL_RE.test(specialty)) errors.push('Специализация содержит недопустимые символы');
  else if (specialty.length < 2 || !SPECIALTY_RE.test(specialty)) {
    errors.push('Специализация: буквы, цифры, пробел и дефис');
  }

  if (!experience) errors.push('Укажите стаж');
  else if (/^-/.test(experience)) errors.push('Стаж не может быть отрицательным');
  else if (!INTEGER_RE.test(experience)) errors.push('Стаж должен быть целым числом без ведущих нулей');
  else {
    const years = Number(experience);
    if (years < limits.MIN_EXPERIENCE || years > limits.MAX_EXPERIENCE) {
      errors.push(`Стаж должен быть от ${limits.MIN_EXPERIENCE} до ${limits.MAX_EXPERIENCE} лет`);
    }
  }

  if (!price) errors.push('Укажите стоимость часа');
  else if (!PRICE_RE.test(price)) errors.push('Стоимость часа должна быть числом, не больше двух знаков в копейках');
  else {
    const amount = Number(price.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < limits.MIN_PRICE || amount > limits.MAX_PRICE) {
      errors.push(`Стоимость часа должна быть от ${limits.MIN_PRICE} до ${limits.MAX_PRICE} BYN`);
    }
  }

  if (HTML_META_RE.test(about) || URL_RE.test(about)) {
    errors.push('Описание не должно содержать ссылки или символы < и >');
  }
  if (about.length > limits.MAX_ABOUT) errors.push(`Описание не длиннее ${limits.MAX_ABOUT} символов`);

  return errors;
}

export default function Add() {
  const navigate = useNavigate();
  const { showError } = useErrorModal();
  const [limits, setLimits] = useState(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    specialty: '',
    experienceYears: '',
    pricePerHour: '',
    about: '',
  });

  useEffect(() => {
    getLimits().then((value) => {
      if (value) setLimits({ ...DEFAULTS, ...value });
    });
  }, []);

  function patch(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) {
      showError('Подождите', ['Запрос уже отправляется. Не нажимайте кнопку повторно.'], 'Код 429');
      return;
    }
    const errors = validateDoctor(form, limits);
    if (errors.length) {
      showError('Карточка не отправлена', errors, 'Код 400');
      return;
    }
    const fullName = collapseSpaces(form.fullName);
    if (!window.confirm(`Добавить карточку врача «${fullName}» в список?`)) {
      showError('Операция отменена', ['Карточка не сохранена.'], 'Код 0');
      return;
    }
    setBusy(true);
    try {
      const body = await sendJson('/api/doctors', 'POST', {
        fullName,
        specialty: collapseSpaces(form.specialty),
        experienceYears: form.experienceYears.trim(),
        pricePerHour: String(form.pricePerHour).trim().replace(',', '.'),
        about: String(form.about || '').trim(),
      });
      navigate(`/catalog/${body.data.id}`);
    } catch (err) {
      const details = Array.isArray(err.details) && err.details.length ? err.details : [err.message];
      showError('Карточка не принята', details, `Код ${err.status || 500}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">Только для вошедшего пользователя</p>
      <h1>Новая карточка врача</h1>
      <p className="lead">После отправки запись сохранится через API. Лимиты читаются из config/validation.txt.</p>
      <form onSubmit={onSubmit} noValidate>
        <label>
          ФИО
          <input
            value={form.fullName}
            maxLength={limits.MAX_FULL_NAME}
            onChange={(event) => patch('fullName', event.target.value)}
          />
        </label>
        <label>
          Специализация
          <input
            value={form.specialty}
            maxLength={limits.MAX_SPECIALTY}
            onChange={(event) => patch('specialty', event.target.value)}
          />
        </label>
        <div className="split">
          <label>
            Стаж, лет
            <input
              value={form.experienceYears}
              onChange={(event) => patch('experienceYears', event.target.value)}
            />
          </label>
          <label>
            Стоимость часа, BYN
            <input
              value={form.pricePerHour}
              onChange={(event) => patch('pricePerHour', event.target.value)}
            />
          </label>
        </div>
        <label>
          О враче
          <textarea
            rows={4}
            maxLength={limits.MAX_ABOUT}
            value={form.about}
            onChange={(event) => patch('about', event.target.value)}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>Добавить</button>
      </form>
    </section>
  );
}
