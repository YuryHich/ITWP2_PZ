import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { getJson } from '../api';
import { usePreferences } from '../context/PreferencesContext';
import { addItem, useAppointmentsDispatch, useAppointmentsState, useAppointmentLimits } from '../context/AppointmentsContext';
import { useErrorModal } from '../components/ErrorModal';

export default function Doctor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const dispatch = useAppointmentsDispatch();
  const { items } = useAppointmentsState();
  const { t } = usePreferences();
  const booked = doctor ? items.some((item) => item.doctorId === doctor.id) : false;
  const { showError } = useErrorModal();
  const limits = useAppointmentLimits();

  useEffect(() => {
    let ignore = false;
    setDoctor(null);
    setMissing(false);
    setError('');
    getJson(`/api/doctors/${id}`)
      .then((body) => { if (!ignore) setDoctor(body.data); })
      .catch((err) => {
        if (ignore) return;
        if (err.status === 404 || err.status === 400) setMissing(true);
        else {
          setError(err.message);
          showError('Карточка не открылась', [err.message], `Код ${err.status || 500}`);
        }
      });
    return () => { ignore = true; };
  }, [id]);

  if (missing) {
    return <Navigate to="/missing" replace state={{ reason: 'doctor' }} />;
  }

  return (
    <article className="card detail">
      <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>{t.back}</button>
      {error && <p className="errors">{error}</p>}
      {!doctor && !error && <p className="hint">{t.loadingCard}</p>}
      {doctor && (
        <>
          <p className="eyebrow">{doctor.specialty}</p>
          <h1>{doctor.fullName}</h1>
          <p className="lead">{doctor.about}</p>
          <dl className="facts">
            <div><dt>{t.experience}</dt><dd>{doctor.experienceYears} {t.years}</dd></div>
            <div><dt>{t.visitHour}</dt><dd>{doctor.pricePerHour} BYN</dd></div>
            <div><dt>{t.ratingLabel}</dt><dd>{Number(doctor.rating).toFixed(1)}</dd></div>
            <div><dt>{t.idLabel}</dt><dd>{doctor.id}</dd></div>
          </dl>
          <p className="actions">
            <button
              className="btn"
              type="button"
              onClick={() => {
                if (!booked && items.length >= limits.MAX_APPOINTMENTS) {
                  showError('Лимит записей', [`Не больше ${limits.MAX_APPOINTMENTS} врачей.`], 'Код 400');
                  return;
                }
                dispatch(addItem(doctor));
              }}
            >
              {booked ? t.booked : t.book}
            </button>
            <Link to="/catalog">{t.allDoctors}</Link>
          </p>
        </>
      )}
    </article>
  );
}
