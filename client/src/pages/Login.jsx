import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getUser, login } from '../auth';
import { getLimits } from '../api';
import { useErrorModal } from '../components/ErrorModal';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const existing = getUser();
  const [name, setName] = useState(existing?.name || 'Анна Соколова');
  const [maxName, setMaxName] = useState(120);
  const { showError } = useErrorModal();

  useEffect(() => {
    getLimits().then((limits) => {
      if (limits?.MAX_FULL_NAME) setMaxName(limits.MAX_FULL_NAME);
    });
  }, []);

  function onSubmit(event) {
    event.preventDefault();
    const value = String(name || '').trim();
    const errors = [];
    if (!value) errors.push('Укажите, как к вам обращаться');
    if (value.length > maxName) errors.push(`Имя не длиннее ${maxName} символов`);
    if (/[<>]/.test(value) || /https?:\/\//i.test(value)) errors.push('Имя содержит недопустимые символы');
    if (errors.length) {
      showError('Вход не выполнен', errors, 'Код 400');
      return;
    }
    login(value)
      .then(() => {
        const destination = location.state?.from || '/dashboard';
        navigate(destination, { replace: true });
      })
      .catch((err) => {
        showError('Вход не выполнен', [err.message || 'Сервер не ответил'], `Код ${err.status || 500}`);
      });
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">Имитация входа</p>
      <h1>Вход</h1>
      {location.state?.from && (
        <p className="errors">Код 401 · Чтобы открыть кабинет, сначала войдите.</p>
      )}
      <p className="lead">
        Пароля нет: имя сохраняется в браузере и открывает кабинет. Если вы пришли
        с закрытой страницы, после входа вернётесь именно на неё.
      </p>
      <form onSubmit={onSubmit}>
        <label>
          Как к вам обращаться
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={maxName} />
        </label>
        <button className="btn" type="submit">Войти в кабинет</button>
      </form>
    </section>
  );
}
