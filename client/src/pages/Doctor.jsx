import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { getJson } from '../api';
import { useErrorModal } from '../components/ErrorModal';

export default function Doctor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');
  const { showError } = useErrorModal();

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
      <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>Назад</button>
      {error && <p className="errors">{error}</p>}
      {!doctor && !error && <p className="hint">Загружаем карточку…</p>}
      {doctor && (
        <>
          <p className="eyebrow">{doctor.specialty}</p>
          <h1>{doctor.fullName}</h1>
          <p className="lead">{doctor.about}</p>
          <dl className="facts">
            <div><dt>Стаж</dt><dd>{doctor.experienceYears} лет</dd></div>
            <div><dt>Час приёма</dt><dd>{doctor.pricePerHour} BYN</dd></div>
            <div><dt>Рейтинг</dt><dd>{Number(doctor.rating).toFixed(1)}</dd></div>
            <div><dt>Номер</dt><dd>{doctor.id}</dd></div>
          </dl>
          <p><Link to="/catalog">Ко всем врачам</Link></p>
        </>
      )}
    </article>
  );
}
