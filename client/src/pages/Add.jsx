import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLimits, sendJson } from '../api';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';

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

const NAME_CHARS = /[A-Za-zА-Яа-яЁёІіЎў'’.\-\s]/;
const SPECIALTY_CHARS = /[A-Za-zА-Яа-яЁёІіЎў0-9\s\-]/;

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function letterCount(value) {
  return (value.match(/[A-Za-zА-Яа-яЁёІіЎў]/g) || []).length;
}

function stripLeadingPlus(text) {
  return text.startsWith('+') ? text.slice(1) : text;
}

function numericValue(text) {
  return Number(String(text).replace(',', '.'));
}

function isSignedZero(text) {
  const value = numericValue(stripLeadingPlus(text));
  return text !== '' && Number.isFinite(value) && value === 0;
}

function fractionDigits(text) {
  const normalized = String(text).replace(',', '.');
  const dot = normalized.indexOf('.');
  if (dot < 0) return 0;
  return normalized.slice(dot + 1).replace(/[^\d]/g, '').length;
}

function keepChars(value, test) {
  return String(value || '').split('').filter((ch) => test.test(ch)).join('');
}

function sanitizePrice(value) {
  let next = '';
  let sep = '';
  String(value || '').split('').forEach((ch) => {
    if (/\d/.test(ch)) {
      if (!sep && next === '0' && ch === '0') return;
      next += ch;
      return;
    }
    if ((ch === '.' || ch === ',') && !sep) {
      sep = ch;
      next += ch;
    }
  });
  if (sep) {
    const parts = next.split(sep);
    next = `${parts[0]}${sep}${String(parts[1] || '').slice(0, 2)}`;
  }
  return next;
}

function sanitizeField(field, value) {
  if (field === 'fullName') return keepChars(value, NAME_CHARS);
  if (field === 'specialty') return keepChars(value, SPECIALTY_CHARS);
  if (field === 'experienceYears') return String(value || '').replace(/\D/g, '');
  if (field === 'pricePerHour') return sanitizePrice(value);
  if (field === 'about') return String(value || '').replace(/[<>]/g, '');
  return value;
}

function validateDoctor(form, limits) {
  const errors = [];
  const fullName = collapseSpaces(form.fullName);
  const specialty = collapseSpaces(form.specialty);
  let experience = String(form.experienceYears || '').trim();
  let price = String(form.pricePerHour || '').trim();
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
  else {
    experience = stripLeadingPlus(experience);
    if (isSignedZero(experience)) experience = '0';
    const years = numericValue(experience);
    if (Number.isFinite(years)) {
      if (years < limits.MIN_EXPERIENCE || years > limits.MAX_EXPERIENCE) {
        errors.push(`Стаж должен быть от ${limits.MIN_EXPERIENCE} до ${limits.MAX_EXPERIENCE} лет`);
      } else if (!INTEGER_RE.test(experience)) {
        errors.push('Стаж должен быть целым числом без ведущих нулей');
      }
    } else {
      errors.push('Стаж должен быть целым числом без ведущих нулей');
    }
  }

  if (!price) errors.push('Укажите стоимость часа');
  else {
    price = stripLeadingPlus(price);
    if (isSignedZero(price)) price = '0';
    const amount = numericValue(price);
    if (Number.isFinite(amount)) {
      if (amount < limits.MIN_PRICE || amount > limits.MAX_PRICE) {
        errors.push(`Стоимость часа должна быть от ${limits.MIN_PRICE} до ${limits.MAX_PRICE} BYN`);
      } else if (fractionDigits(price) > 2 || !PRICE_RE.test(price.replace(',', '.'))) {
        errors.push('Стоимость часа должна быть числом без ведущих нулей');
      }
    } else {
      errors.push('Стоимость часа должна быть числом без ведущих нулей');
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
  const { t } = usePreferences();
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
    const next = sanitizeField(field, value);
    const maxLen = field === 'experienceYears'
      ? String(limits.MAX_EXPERIENCE).length
      : field === 'pricePerHour'
        ? String(limits.MAX_PRICE).length + 3
        : undefined;
    setForm((current) => ({
      ...current,
      [field]: maxLen ? next.slice(0, maxLen) : next,
    }));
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
      <p className="eyebrow">{t.addEyebrow}</p>
      <h1>{t.addTitle}</h1>
      <p className="lead">{t.addLead}</p>
      <form onSubmit={onSubmit} noValidate>
        <label>
          {t.fullName}
          <input
            type="text"
            value={form.fullName}
            maxLength={limits.MAX_FULL_NAME}
            autoComplete="name"
            spellCheck="false"
            onChange={(event) => patch('fullName', event.target.value)}
          />
        </label>
        <label>
          {t.specialty}
          <input
            type="text"
            value={form.specialty}
            maxLength={limits.MAX_SPECIALTY}
            autoComplete="off"
            onChange={(event) => patch('specialty', event.target.value)}
          />
        </label>
        <div className="split">
          <label>
            {t.experienceYears}
            <input
              type="text"
              inputMode="numeric"
              maxLength={String(limits.MAX_EXPERIENCE).length}
              autoComplete="off"
              value={form.experienceYears}
              onChange={(event) => patch('experienceYears', event.target.value)}
            />
          </label>
          <label>
            {t.pricePerHour}
            <input
              type="text"
              inputMode="decimal"
              maxLength={String(limits.MAX_PRICE).length + 3}
              autoComplete="off"
              value={form.pricePerHour}
              onChange={(event) => patch('pricePerHour', event.target.value)}
            />
          </label>
        </div>
        <label>
          {t.aboutDoctor}
          <textarea
            rows={4}
            maxLength={limits.MAX_ABOUT}
            value={form.about}
            onChange={(event) => patch('about', event.target.value)}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>{t.submitAdd}</button>
      </form>
    </section>
  );
}
