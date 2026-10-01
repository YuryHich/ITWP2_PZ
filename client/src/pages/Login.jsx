import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getUser, login } from '../auth';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const existing = getUser();
  const [name, setName] = useState(existing?.name || 'Анна Соколова');

  function onSubmit(event) {
    event.preventDefault();
    login(name);
    const destination = location.state?.from || '/dashboard';
    navigate(destination, { replace: true });
  }

  return (
    <section className="card form-card">
      <p className="eyebrow">Имитация входа</p>
      <h1>Вход</h1>
      <p className="lead">
        Пароля нет: имя сохраняется в браузере и открывает кабинет. Если вы пришли
        с закрытой страницы, после входа вернётесь именно на неё.
      </p>
      <form onSubmit={onSubmit}>
        <label>
          Как к вам обращаться
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <button className="btn" type="submit">Войти в кабинет</button>
      </form>
    </section>
  );
}
