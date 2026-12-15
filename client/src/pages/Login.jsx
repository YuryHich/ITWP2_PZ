import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginPatient } from '../auth';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';
import { codeLabel, explainError } from '../formChecks';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DEMOS = [
  { email: 'patient@medconnect.by', password: 'Patient123!', labelKey: 'demoPatient' },
  { email: 'doctor@medconnect.by', password: 'Doctor123!', labelKey: 'demoDoctor' },
  { email: 'admin@medconnect.by', password: 'Admin123!', labelKey: 'demoAdmin' },
];

function emailIssue(value, t) {
  const text = String(value || '').trim();
  if (!text) return t.needEmail;
  if (text.length > 120) return t.emailMax.replace('{max}', '120');
  if (!EMAIL_RE.test(text)) return t.emailShape;
  return '';
}

function passwordIssue(value, t) {
  if (!value) return t.needPassword;
  if (value.length < 8 || value.length > 80 || !/[A-Za-zА-Яа-яЁё]/.test(value) || !/\d/.test(value)) return t.passwordRule;
  return '';
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = usePreferences();
  const { showError } = useErrorModal();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  function goNext() {
    navigate(location.state?.from || '/dashboard', { replace: true });
  }

  function fail(err) {
    const text = err.status === 401 ? t.badLogin : explainError(t, err);
    showError(t.notSaved, [text], codeLabel(t, err.status));
  }

  function onSubmit(event) {
    event.preventDefault();
    const problems = [emailIssue(email, t), passwordIssue(password, t)].filter(Boolean);
    if (problems.length) {
      showError(t.notSaved, problems, codeLabel(t, 400));
      return;
    }
    setBusy(true);
    loginPatient(email, password)
      .then(goNext)
      .catch(fail)
      .finally(() => setBusy(false));
  }

  function signIn(nextEmail, nextPassword) {
    setEmail(nextEmail);
    setPassword(nextPassword);
    setBusy(true);
    loginPatient(nextEmail, nextPassword)
      .then(goNext)
      .catch(fail)
      .finally(() => setBusy(false));
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">{t.loginEyebrow}</p>
      <h1>{t.login}</h1>
      {location.state?.from && <p className="errors">{t.loginNeedAuth}</p>}
      <p className="lead">{t.loginLead}</p>
      <form onSubmit={onSubmit} noValidate>
        <label>
          {t.loginEmail}
          <input
            type="email"
            value={email}
            maxLength={120}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value.slice(0, 120))}
          />
        </label>
        <label>
          {t.loginPassword}
          <input
            type="password"
            value={password}
            maxLength={80}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value.slice(0, 80))}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>{t.loginSubmit}</button>
      </form>
      <p className="eyebrow">{t.demoTitle}</p>
      <p className="actions">
        {DEMOS.map((demo) => (
          <button
            className="btn btn-ghost"
            type="button"
            key={demo.email}
            disabled={busy}
            onClick={() => signIn(demo.email, demo.password)}
          >
            {t[demo.labelKey]} · {demo.email} · {demo.password}
          </button>
        ))}
      </p>
      <p><Link to="/register">{t.loginRegister}</Link></p>
    </section>
  );
}
