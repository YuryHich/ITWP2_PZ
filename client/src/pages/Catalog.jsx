import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getJson } from '../api';
import { usePreferences } from '../context/PreferencesContext';
import { addItem, useAppointmentsDispatch, useAppointmentsState, useAppointmentLimits } from '../context/AppointmentsContext';
import { useErrorModal } from '../components/ErrorModal';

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
  const dispatch = useAppointmentsDispatch();
  const { items } = useAppointmentsState();
  const { t } = usePreferences();
  const { showError } = useErrorModal();
  const limits = useAppointmentLimits();

  useEffect(() => {
    let ignore = false;
    setError('');
    getJson(`/api/doctors?sort=${sort}&order=asc&limit=50`)
      .then((body) => { if (!ignore) setDoctors(body.data); })
      .catch((err) => {
        if (ignore) return;
        setError(err.message);
        showError('Каталог недоступен', [err.message], `Код ${err.status || 500}`);
      });
    return () => { ignore = true; };
  }, [sort]);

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
      {error && <p className="errors">{error}. Запустите сервер: npm run dev в корне проекта.</p>}
      <div className="cards">
        {doctors.map((doctor) => (
          <article className="card" key={doctor.id}>
            <p className="eyebrow">{doctor.specialty}</p>
            <h2>{doctor.fullName}</h2>
            <p>{doctor.about}</p>
            <p className="meta">{doctor.pricePerHour} BYN / {t.hour} · {t.rating} {Number(doctor.rating).toFixed(1)}</p>
            <p className="actions">
              <Link to={`/catalog/${doctor.id}`}>{t.more}</Link>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  if (!items.some((item) => item.doctorId === doctor.id)
                    && items.length >= limits.MAX_APPOINTMENTS) {
                    showError('Лимит записей', [`Не больше ${limits.MAX_APPOINTMENTS} врачей. Смените MAX_APPOINTMENTS в config/validation.txt.`], 'Код 400');
                    return;
                  }
                  dispatch(addItem(doctor));
                }}
              >
                {items.some((item) => item.doctorId === doctor.id) ? t.booked : t.book}
              </button>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
