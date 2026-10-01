import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import { getUser } from '../auth';
import { usePreferences } from '../context/PreferencesContext';

export default function Layout() {
  const location = useLocation();
  const { t } = usePreferences();
  const [user, setUser] = useState(getUser);

  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('mc-auth', sync);
    return () => window.removeEventListener('mc-auth', sync);
  }, []);

  return (
    <div className="app">
      <Header userName={user?.name || t.guest} />
      <p className="crumb">{location.pathname}</p>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">MedConnect · клиент на React Router</footer>
    </div>
  );
}
