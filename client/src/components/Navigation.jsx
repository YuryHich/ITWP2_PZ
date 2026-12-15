import { NavLink } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';
import { useAppointmentsState } from '../context/AppointmentsContext';
import UserMenu from './UserMenu';
import { useAuthUser } from '../auth';

function linkClass({ isActive }) {
  return isActive ? 'nav-link active' : 'nav-link';
}

/**
 * userName этому компоненту не нужен: меню и переключатели берут данные из контекста.
 * Проп существует только чтобы дойти до UserAvatar. Это и есть prop drilling.
 */
export default function Navigation({ userName }) {
  const { t, theme, toggleTheme, locale, setLocale } = usePreferences();
  const { items } = useAppointmentsState();
  const user = useAuthUser();

  return (
    <>
      <NavLink to="/" className="logo" end>MedConnect</NavLink>
      <nav className="nav">
        <NavLink to="/" end className={linkClass}>{t.home}</NavLink>
        <NavLink to="/catalog" className={linkClass}>{t.catalog}</NavLink>
        {user?.role === 'admin' && <NavLink to="/add" className={linkClass}>{t.add}</NavLink>}
        <NavLink to="/about" className={linkClass}>{t.about}</NavLink>
        <a href="/api-docs" className="nav-link">{t.api}</a>
        {user
          ? <NavLink to="/dashboard" className={linkClass}>{t.dashboard}</NavLink>
          : <NavLink to="/login" className={linkClass}>{t.login}</NavLink>}
        <span className="count">{items.length}</span>
      </nav>
      <div className="prefs">
        <button className="btn btn-ghost" type="button" onClick={toggleTheme}>
          {t.theme}: {theme === 'light' ? t.themeLight : t.themeDark}
        </button>
        <label className="lang">
          {t.language}
          <select value={locale} onChange={(event) => setLocale(event.target.value)}>
            <option value="ru">RU</option>
            <option value="en">EN</option>
          </select>
        </label>
      </div>
      <UserMenu userName={userName} />
    </>
  );
}
