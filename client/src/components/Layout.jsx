import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import { displayName, useAuthUser } from '../auth';
import { usePreferences } from '../context/PreferencesContext';

export default function Layout() {
  const location = useLocation();
  const { t } = usePreferences();
  const user = useAuthUser();

  return (
    <div className="app">
      <Header userName={displayName(user, t)} />
      <p className="crumb">{location.pathname}</p>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">{t.footer}</footer>
    </div>
  );
}
