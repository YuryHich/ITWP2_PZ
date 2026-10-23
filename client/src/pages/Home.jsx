import { Link } from 'react-router-dom';
import { usePreferences } from '../context/PreferencesContext';

export default function Home() {
  const { t } = usePreferences();
  return (
    <section className="hero">
      <p className="eyebrow">{t.homeEyebrow}</p>
      <h1>{t.homeTitle}</h1>
      <p className="lead">{t.homeLead}</p>
      <p className="actions">
        <Link className="btn" to="/catalog">{t.openCatalog}</Link>
        <Link className="btn btn-ghost" to="/about">{t.howItWorks}</Link>
      </p>
    </section>
  );
}
