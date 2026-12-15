import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerPatient } from '../auth';
import { useErrorModal } from '../components/ErrorModal';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const { showError } = useErrorModal();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  function onSubmit(event) {
    event.preventDefault();
    if (busy) return;
    const mail = String(email || '').trim().toLowerCase();
    const errors = [];
    if (!mail || mail.length > 120 || !EMAIL_RE.test(mail)) errors.push('Укажите почту в виде имени@домен.');
    if (password.length < 8 || password.length > 80 || !/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
      errors.push('Пароль: от 8 символов, хотя бы одна буква и одна цифра.');
    }
    if (errors.length) {
      showError('Регистрация не выполнена', errors, 'Код 400');
      return;
    }
    setBusy(true);
    registerPatient(mail, password)
      .then(() => navigate('/login', { replace: true, state: { email: mail } }))
      .catch((err) => {
        const details = Array.isArray(err.details) && err.details.length ? err.details : [err.message];
        showError('Регистрация не выполнена', details, `Код ${err.status || 500}`);
      })
      .finally(() => setBusy(false));
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">Пациент</p>
      <h1>Регистрация</h1>
      <p className="lead">
        Почта сохранится открыто. Пароль в файл не попадает: хранится хэш от почты вместе с паролем.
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
            autoComplete="new-password"
            maxLength={80}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>Зарегистрироваться</button>
      </form>
      <p className="hint">
        Уже есть аккаунт? <Link to="/login">Войти</Link>
      </p>
    </section>
  );
}
