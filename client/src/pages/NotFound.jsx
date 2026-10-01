import { Link, useLocation } from 'react-router-dom';

export default function NotFound() {
  const location = useLocation();
  const aboutDoctor = location.state?.reason === 'doctor';

  return (
    <section className="card status-card">
      <p className="eyebrow">404</p>
      <h1>{aboutDoctor ? 'Такого врача нет в каталоге' : 'Такой страницы нет'}</h1>
      <p className="lead">
        Адрес {location.pathname} не совпал ни с одним маршрутом приложения.
      </p>
      <p><Link className="btn" to="/">На главную</Link></p>
    </section>
  );
}
