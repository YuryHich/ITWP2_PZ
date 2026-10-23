import { usePreferences } from '../context/PreferencesContext';

export default function About() {
  const { t } = usePreferences();
  return (
    <section className="card prose">
      <p className="eyebrow">{t.about}</p>
      <h1>{t.aboutTitle}</h1>
      <p>{t.aboutP1}</p>
      <p>{t.aboutP2}</p>
    </section>
  );
}
