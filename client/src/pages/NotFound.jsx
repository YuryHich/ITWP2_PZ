import { Link, useLocation } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';

export default function NotFound() {
  const location = useLocation();
  const { t } = usePreferences();
  const aboutDoctor = location.state?.reason === 'doctor';

  return (
    <section className="card status-card">
      <p className="eyebrow">404</p>
      <h1>{aboutDoctor ? t.missingDoctor : t.missingPage}</h1>
      <p className="lead">{t.missingLead.replace('{path}', location.pathname)}</p>
      <p><Link className="btn" to="/">{t.toHome}</Link></p>
    </section>
  );
}
