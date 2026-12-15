import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getLimits, sendJson } from '../api';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';
import {
  codeLabel,
  collapseSpaces,
  explainError,
  issueText,
  limitsOr,
  sanitizeInput,
  validateDoctor,
} from '../formChecks';

export default function Add() {
  const navigate = useNavigate();
  const { t } = usePreferences();
  const { showError } = useErrorModal();
  const [limits, setLimits] = useState(limitsOr());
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
      if (value) setLimits(limitsOr(value));
    });
  }, []);

  function patch(field, value) {
    const kind = field === 'experienceYears' ? 'digits' : field === 'pricePerHour' ? 'price' : field === 'about' ? 'about' : field;
    const maxLen = field === 'experienceYears'
      ? String(limits.MAX_EXPERIENCE).length
      : field === 'pricePerHour'
        ? String(limits.MAX_PRICE).length + 3
        : field === 'fullName'
          ? limits.MAX_FULL_NAME
          : field === 'specialty'
            ? limits.MAX_SPECIALTY
            : limits.MAX_ABOUT;
    setForm((current) => ({ ...current, [field]: sanitizeInput(kind, value, maxLen) }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (busy) {
      showError(t.wait, [t.sending], codeLabel(t, 429));
      return;
    }
    const issues = validateDoctor(form, limits);
    if (issues.length) {
      showError(t.cardNotSent, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    const fullName = collapseSpaces(form.fullName);
    if (!window.confirm(t.confirmAdd.replace('{name}', fullName))) {
      showError(t.cancelledOp, [t.notStored], codeLabel(t, 0));
      return;
    }
    setBusy(true);
    try {
      const body = await sendJson('/api/doctors', 'POST', {
        fullName,
        specialty: collapseSpaces(form.specialty),
        experienceYears: Number(form.experienceYears),
        pricePerHour: Number(String(form.pricePerHour).replace(',', '.')),
        about: String(form.about || '').trim(),
      });
      navigate(`/catalog/${body.data.id}`);
    } catch (err) {
      showError(t.cardRejected, [explainError(t, err)], codeLabel(t, err.status));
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
