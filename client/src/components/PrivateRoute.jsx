import { Navigate, useLocation } from 'react-router-dom';
import { getUser } from '../auth';
import { usePreferences } from '../context/PreferencesContext';

/** Неавторизованного пользователя уводим на вход и запоминаем, откуда он пришёл. */
export default function PrivateRoute({ children, role }) {
  const location = useLocation();
  const { t } = usePreferences();
  const user = getUser();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role && user.role !== role) {
    return (
      <section className="card status-card">
        <p className="eyebrow">{t.forbidden}</p>
        <h1>{t.adminOnlyPage}</h1>
      </section>
    );
  }
  return children;
}
