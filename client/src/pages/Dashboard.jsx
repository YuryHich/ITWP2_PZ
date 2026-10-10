import { Link, useNavigate } from 'react-router-dom';
import { getUser, logout } from '../auth';

export default function Dashboard() {
  const navigate = useNavigate();
  const user = getUser();

  function onLogout() {
    logout().then(() => navigate('/', { replace: true }));
  }

  return (
    <section className="card prose">
      <p className="eyebrow">Кабинет</p>
      <h1>Здравствуйте, {user?.name}</h1>
      <p>
        Эта страница закрыта маршрутом. Без входа React Router сразу открывает форму,
        а адрес кабинета запоминает, чтобы вернуть вас сюда.
      </p>
      <p className="actions">
        <Link className="btn" to="/add">Новая карточка врача</Link>
        <button className="btn btn-ghost" type="button" onClick={onLogout}>Выйти</button>
      </p>
    </section>
  );
}
