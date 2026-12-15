import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginPatient, loginRole } from '../auth';
import { useErrorModal } from '../components/ErrorModal';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const { showError } = useErrorModal();

  function goNext() {
    const destination = location.state?.from || '/dashboard';
    navigate(destination, { replace: true });
  }

  function fail(err) {
    const details = Array.isArray(err.details) && err.details.length ? err.details : [err.message || 'Сервер не ответил'];
    showError('Вход не выполнен', details, `Код ${err.status || 500}`);
  }

  function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const mail = String(email || '').trim().toLowerCase();
    const errors = [];
    if (!mail || mail.length > 120 || !EMAIL_RE.test(mail)) errors.push('Укажите почту в виде имени@домен.');
    if (!password) errors.push('Укажите пароль.');
    if (errors.length) {
      showError('Вход не выполнен', errors, 'Код 400');
      return;
    }
    setBusy(true);
    loginPatient(mail, password)
      .then(goNext)
      .catch(fail)
      .finally(() => setBusy(false));
  }

  function enterAs(role) {
    if (busy) return;
    setBusy(true);
    loginRole(role)
      .then(goNext)
      .catch(fail)
      .finally(() => setBusy(false));
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">Вход</p>
      <h1>Вход в MedConnect</h1>
      {location.state?.from && (
        <p className="errors">Код 401 · Чтобы открыть эту страницу, сначала войдите.</p>
      )}
      <p className="lead">
        Пациент входит почтой и паролем. Врач и администратор входят кнопкой, отдельного пароля у них нет.
      </p>
      <form onSubmit={onSubmit}>
        <label>
          Почта
          <input
            type="email"
            autoComplete="username"
            maxLength={120}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label>
          Пароль
          <input
            type="password"
            autoComplete="current-password"
            maxLength={80}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>Войти как пациент</button>
      </form>
      <p className="hint">
        Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
      </p>
      <p className="actions">
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => enterAs('doctor')}>
          Войти как врач
        </button>
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => enterAs('admin')}>
          Войти как администратор
        </button>
      </p>
    </section>
  );
}
