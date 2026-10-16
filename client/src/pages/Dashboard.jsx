import { Link, useNavigate } from 'react-router-dom';
import { getUser, logout } from '../auth';
import { usePreferences } from '../context/PreferencesContext';
import {
  clearAppointments,
  removeItem,
  setHours,
  useAppointmentsDispatch,
  useAppointmentsState,
  useAppointmentLimits,
} from '../context/AppointmentsContext';

export default function Dashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const { t } = usePreferences();
  const { items } = useAppointmentsState();
  const dispatch = useAppointmentsDispatch();
  const limits = useAppointmentLimits();
  const total = items.reduce((sum, item) => sum + item.hours * item.pricePerHour, 0);

  function onLogout() {
    logout().then(() => navigate('/', { replace: true }));
  }

  return (
    <section className="card prose">
      <p className="eyebrow">{t.dashboard}</p>
      <h1>{t.hello}, {user?.name}</h1>

      <details className="drill" open>
        <summary>{t.drilling}</summary>
        <pre className="tree">{`App
 └ Header          получает userName, не показывает
    └ Navigation   получает userName, не показывает
       └ UserMenu  получает userName, не показывает
          └ UserAvatar  показывает «${user?.name}»`}</pre>
        <p>{t.drillNote}</p>
      </details>

      <h2>{t.appointments}</h2>
      {items.length === 0 && <p>{t.empty}</p>}
      {items.length > 0 && (
        <ul className="appointments">
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.doctorName}</strong>
                <span>{item.specialty} · {item.pricePerHour} BYN</span>
              </div>
              <label>
                {t.hours}
                <input
                  type="number"
                  min={limits.MIN_HOURS}
                  max={limits.MAX_HOURS}
                  value={item.hours}
                  onChange={(event) => dispatch(setHours(item.id, event.target.value))}
                />
              </label>
              <button className="btn btn-ghost" type="button" onClick={() => dispatch(removeItem(item.id))}>
                {t.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="total">{t.total}: {total} BYN</p>
      <p className="actions">
        <Link className="btn" to="/add">{t.add}</Link>
        <button className="btn btn-ghost" type="button" onClick={() => dispatch(clearAppointments())}>{t.clear}</button>
        <button className="btn btn-ghost" type="button" onClick={onLogout}>{t.logout}</button>
      </p>
    </section>
  );
}
