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
        {user?.role === 'admin'
          ? 'Вы администратор: можно добавлять, править и удалять карточки, консультации и отзывы.'
          : 'Можно оставить отзыв и записаться на консультацию. Карточки врачей меняет только администратор.'}
      </p>
      <p className="actions">
        {user?.role === 'admin' && <Link className="btn" to="/add">Новая карточка врача</Link>}
        <button className="btn btn-ghost" type="button" onClick={onLogout}>Выйти</button>
      </p>
    </section>
  );
}
