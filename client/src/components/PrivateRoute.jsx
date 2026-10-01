import { Navigate, useLocation } from 'react-router-dom';
import { getUser } from '../auth';

/** Неавторизованного пользователя уводим на вход и запоминаем, откуда он пришёл. */
export default function PrivateRoute({ children }) {
  const location = useLocation();
  if (!getUser()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
