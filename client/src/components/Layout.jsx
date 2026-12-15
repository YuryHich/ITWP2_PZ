import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { getUser } from '../auth';

function linkClass({ isActive }) {
  return isActive ? 'nav-link active' : 'nav-link';
}

export default function Layout() {
  const location = useLocation();
  const [user, setUser] = useState(getUser);

  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('mc-auth', sync);
    return () => window.removeEventListener('mc-auth', sync);
  }, []);

  return (
    <div className="app">
      <header className="site-header">
        <NavLink to="/" className="logo" end>MedConnect</NavLink>
        <nav className="nav">
          <NavLink to="/" end className={linkClass}>Главная</NavLink>
          <NavLink to="/catalog" className={linkClass}>Каталог</NavLink>
          {user?.role === 'admin' && <NavLink to="/add" className={linkClass}>Новая карточка</NavLink>}
          <NavLink to="/about" className={linkClass}>О проекте</NavLink>
          <a href="/api-docs" className="nav-link">API</a>
          {user
            ? <NavLink to="/dashboard" className={linkClass}>Кабинет</NavLink>
            : <NavLink to="/login" className={linkClass}>Вход</NavLink>}
        </nav>
        <span className="who">{user ? user.name : 'Не авторизован'}</span>
      </header>
      <p className="crumb">{location.pathname}</p>
      <main>
        <Outlet />
      </main>
      <footer className="site-footer">MedConnect · клиент на React Router</footer>
    </div>
  );
}
