import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getJson } from '../api';
import { usePreferences } from '../context/PreferencesContext';
import { useErrorModal } from '../components/ErrorModal';
import { codeLabel, explainError } from '../formChecks';

const SORTS = [
  { value: 'fullName', labelKey: 'sortName' },
  { value: 'pricePerHour', labelKey: 'sortPrice' },
  { value: 'rating', labelKey: 'sortRating' },
];

export default function Catalog() {
  const [params, setParams] = useSearchParams();
  const sort = SORTS.some((item) => item.value === params.get('sort')) ? params.get('sort') : 'fullName';
  const [doctors, setDoctors] = useState([]);
  const [error, setError] = useState('');
  const { t } = usePreferences();
  const { showError } = useErrorModal();

  useEffect(() => {
    let ignore = false;
    setError('');
    getJson(`/api/doctors?sort=${sort}&order=asc&limit=50`)
      .then((body) => { if (!ignore) setDoctors(body.data); })
      .catch((err) => {
        if (ignore) return;
        setError(explainError(t, err));
        showError(t.catalogDown, [explainError(t, err)], codeLabel(t, err.status));
      });
    return () => { ignore = true; };
  }, [sort, t]);

  return (
    <section>
      <div className="section-head">
        <div>
          <p className="eyebrow">{t.catalogLabel}</p>
          <h1>{t.doctors}</h1>
        </div>
        <label className="sort">
          {t.order}
          <select
            value={sort}
            onChange={(event) => setParams({ sort: event.target.value })}
          >
            {SORTS.map((item) => <option key={item.value} value={item.value}>{t[item.labelKey]}</option>)}
          </select>
        </label>
      </div>
      {error && <p className="errors">{error}. {t.catalogHint}</p>}
      <div className="cards">
        {doctors.map((doctor) => (
          <article className="card" key={doctor.id}>
            <p className="eyebrow">{doctor.specialty}</p>
            <h2>{doctor.fullName}</h2>
            <p>{doctor.about}</p>
            <p className="meta">{doctor.pricePerHour} BYN / {t.hour} · {t.rating} {Number(doctor.rating).toFixed(1)}</p>
            <p className="actions">
              <Link to={`/catalog/${doctor.id}`}>{t.more}</Link>
              <Link className="btn" to={`/catalog/${doctor.id}`}>{t.book}</Link>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
