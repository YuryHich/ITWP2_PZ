import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerPatient } from '../auth';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';
import { codeLabel, explainError } from '../formChecks';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const { t } = usePreferences();
  const { showError } = useErrorModal();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  function onSubmit(event) {
    event.preventDefault();
    const problems = [];
    const mail = email.trim();
    if (!mail) problems.push(t.needEmail);
    else if (mail.length > 120) problems.push(t.emailMax.replace('{max}', '120'));
    else if (!EMAIL_RE.test(mail)) problems.push(t.emailShape);
    if (!password) problems.push(t.needPassword);
    else if (password.length < 8 || password.length > 80 || !/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
      problems.push(t.passwordRule);
    }
    if (problems.length) {
      showError(t.notSaved, problems, codeLabel(t, 400));
      return;
    }
    setBusy(true);
    registerPatient(mail, password)
      .then(() => navigate('/login', { replace: true, state: { email: mail } }))
      .catch((err) => {
        const text = err.status === 409 ? t.emailTaken : explainError(t, err);
        showError(t.notSaved, [text], codeLabel(t, err.status));
      })
      .finally(() => setBusy(false));
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">{t.register}</p>
      <h1>{t.registerTitle}</h1>
      <p className="lead">{t.registerLead}</p>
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
            autoComplete="new-password"
            onChange={(event) => setPassword(event.target.value.slice(0, 80))}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>{t.registerSubmit}</button>
      </form>
      <p><Link to="/login">{t.registerHave}</Link></p>
    </section>
  );
}
