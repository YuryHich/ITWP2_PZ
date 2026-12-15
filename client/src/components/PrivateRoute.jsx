import { Link, Navigate, useLocation } from 'react-router-dom';
import { getUser } from '../auth';

/** Невошедшего уводим на вход. Вошедшего без нужной роли оставляем на странице с кодом 403. */
export default function PrivateRoute({ children, role }) {
  const location = useLocation();
  const user = getUser();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role && user.role !== role) {
    return (
      <section className="card status-card">
        <p className="eyebrow">403</p>
        <h1>Эта страница только для администратора</h1>
        <p className="lead">Добавлять карточки может только администратор. Войдите кнопкой «Войти как администратор».</p>
        <p><Link className="btn" to="/catalog">В каталог</Link></p>
      </section>
    );
  }
  return children;
}
