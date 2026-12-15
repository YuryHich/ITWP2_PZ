import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { getJson, getLimits, postJson, sendJson } from '../api';
import { getUser } from '../auth';
import { useErrorModal } from '../components/ErrorModal';
import {
  lastBookableDay,
  localToday,
  sanitizeInput,
  validateConsultation,
  validateReview,
  yearsWord,
} from '../formChecks';
import { collapseSpaces, validateDoctor } from './Add';

const DEFAULTS = {
  MAX_FULL_NAME: 120,
  MAX_SPECIALTY: 80,
  MAX_ABOUT: 2000,
  MIN_EXPERIENCE: 0,
  MAX_EXPERIENCE: 70,
  MIN_PRICE: 0,
  MAX_PRICE: 10000,
  MAX_PATIENT_NAME: 120,
  MAX_AUTHOR: 80,
  MAX_COMMENT: 2000,
  MIN_RATING: 1,
  MAX_RATING: 5,
  BOOKING_DAYS_AHEAD: 365,
};

const STATUS = { scheduled: 'назначена', completed: 'завершена', cancelled: 'отменена' };
const FORMAT = { video: 'видео', chat: 'чат' };

function messagesOf(err) {
  return Array.isArray(err.details) && err.details.length ? err.details : [err.message || 'Ошибка запроса'];
}

function doctorFields(source) {
  return {
    fullName: source.fullName || '',
    specialty: source.specialty || '',
    experienceYears: String(source.experienceYears ?? ''),
    pricePerHour: String(source.pricePerHour ?? ''),
    about: source.about || '',
  };
}

function consultFields(source) {
  return {
    patientName: source.patientName || '',
    date: source.date || '',
    startTime: source.startTime || '',
    endTime: source.endTime || '',
    format: source.format || 'video',
    price: String(source.price ?? ''),
    status: source.status || 'scheduled',
  };
}

function mergeUntouched(current, incoming, touched) {
  const next = { ...current };
  Object.keys(incoming).forEach((key) => {
    if (!touched.current.has(key)) next[key] = incoming[key];
  });
  return next;
}

export default function Doctor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showError } = useErrorModal();
  const user = getUser();
  const role = user?.role || 'guest';
  const canWrite = role === 'patient' || role === 'doctor' || role === 'admin';
  const isAdmin = role === 'admin';

  const [doctor, setDoctor] = useState(null);
  const [consultations, setConsultations] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [missing, setMissing] = useState(false);
  const [limits, setLimits] = useState(DEFAULTS);
  const [reviewForm, setReviewForm] = useState({ author: '', rating: '', comment: '' });
  const [consultForm, setConsultForm] = useState({
    patientName: '', date: '', startTime: '', endTime: '', format: 'video', price: '',
  });
  const [editingDoctor, setEditingDoctor] = useState(false);
  const [doctorForm, setDoctorForm] = useState(null);
  const [doctorRevision, setDoctorRevision] = useState(0);
  const [doctorNote, setDoctorNote] = useState('');
  const [doctorDead, setDoctorDead] = useState(false);
  const [editConsult, setEditConsult] = useState(null);
  const doctorTouched = useRef(new Set());
  const consultTouched = useRef(new Set());
  const doctorSent = useRef(false);
  const consultSent = useRef(false);

  function fail(title, err) {
    showError(title, messagesOf(err), `Код ${err.status || 500}`);
  }

  async function loadCard() {
    const [card, slots, notes] = await Promise.all([
      getJson(`/api/doctors/${id}`),
      getJson(`/api/doctors/${id}/consultations`),
      getJson(`/api/doctors/${id}/reviews`),
    ]);
    setDoctor(card.data);
    setConsultations(slots.data || []);
    setReviews(notes.data || []);
    return card.data;
  }

  useEffect(() => {
    let ignore = false;
    setDoctor(null);
    setMissing(false);
    setEditingDoctor(false);
    setEditConsult(null);
    getLimits().then((value) => {
      if (!ignore && value) setLimits({ ...DEFAULTS, ...value });
    });
    loadCard().catch((err) => {
      if (ignore) return;
      if (err.status === 404 || err.status === 400) setMissing(true);
      else fail('Карточка не открылась', err);
    });
    return () => { ignore = true; };
  }, [id]);

  useEffect(() => {
    if (!editingDoctor) return undefined;
    const timer = setInterval(async () => {
      if (document.hidden || doctorSent.current || doctorDead) return;
      try {
        const body = await getJson(`/api/doctors/${id}`);
        const remote = body.data;
        const revision = Number(remote.revision) || 0;
        if (revision > doctorRevision) {
          setDoctorForm((current) => mergeUntouched(current, doctorFields(remote), doctorTouched));
          setDoctorRevision(revision);
          setDoctor(remote);
          setDoctorNote('Пока форма открыта, запись изменили. Обновлены только поля, которые вы не трогали.');
        }
      } catch (err) {
        if (err.status === 404) setDoctorDead(true);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [editingDoctor, id, doctorRevision, doctorDead]);

  useEffect(() => {
    if (!editConsult) return undefined;
    const timer = setInterval(async () => {
      if (document.hidden || consultSent.current || editConsult.dead) return;
      try {
        const body = await getJson(`/api/consultations/${editConsult.id}`);
        const remote = body.data;
        const revision = Number(remote.revision) || 0;
        if (revision > editConsult.revision) {
          setEditConsult((current) => ({
            ...current,
            form: mergeUntouched(current.form, consultFields(remote), consultTouched),
            revision,
            note: 'Пока форма открыта, консультацию изменили. Обновлены только поля, которые вы не трогали.',
          }));
        }
      } catch (err) {
        if (err.status === 404) {
          setEditConsult((current) => ({ ...current, dead: true, note: 'Эту консультацию уже удалили.' }));
        }
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [editConsult]);

  if (missing) return <Navigate to="/missing" replace state={{ reason: 'doctor' }} />;

  function openDoctorEdit() {
    doctorTouched.current = new Set();
    doctorSent.current = false;
    setDoctorDead(false);
    setDoctorNote('');
    setDoctorForm(doctorFields(doctor));
    setDoctorRevision(Number(doctor.revision) || 0);
    setEditingDoctor(true);
  }

  const priceMax = String(limits.MAX_PRICE).length + 3;
  const ratingMax = String(limits.MAX_RATING).length;
  const experienceMax = String(limits.MAX_EXPERIENCE).length;
  const today = localToday();
  const horizon = lastBookableDay(limits.BOOKING_DAYS_AHEAD);

  function markDoctor(field, value) {
    const kinds = {
      fullName: ['fullName', limits.MAX_FULL_NAME],
      specialty: ['specialty', limits.MAX_SPECIALTY],
      experienceYears: ['digits', experienceMax],
      pricePerHour: ['price', priceMax],
      about: ['about', limits.MAX_ABOUT],
    };
    const [kind, max] = kinds[field];
    doctorTouched.current.add(field);
    setDoctorForm((current) => ({ ...current, [field]: sanitizeInput(kind, value, max) }));
  }

  function markConsult(field, value) {
    let next = value;
    if (field === 'patientName') next = sanitizeInput('fullName', value, limits.MAX_PATIENT_NAME);
    else if (field === 'price') next = sanitizeInput('price', value, priceMax);
    else if (field === 'date') next = sanitizeInput('date', value, 10);
    else if (field === 'startTime' || field === 'endTime') next = sanitizeInput('clock', value, 5);
    consultTouched.current.add(field);
    setEditConsult((current) => ({ ...current, form: { ...current.form, [field]: next } }));
  }

  async function saveDoctor(event) {
    event.preventDefault();
    if (doctorDead || doctorSent.current) return;
    const errors = validateDoctor(doctorForm, limits);
    if (errors.length) {
      showError('Карточка не сохранена', errors, 'Код 400');
      return;
    }
    const fullName = collapseSpaces(doctorForm.fullName);
    if (!window.confirm(`Сохранить карточку «${fullName}»?`)) return;
    doctorSent.current = true;
    try {
      const body = await sendJson('PUT', `/api/doctors/${id}`, {
        fullName,
        specialty: collapseSpaces(doctorForm.specialty),
        experienceYears: String(doctorForm.experienceYears).trim(),
        pricePerHour: String(doctorForm.pricePerHour).trim().replace(',', '.'),
        about: String(doctorForm.about || '').trim(),
        revision: doctorRevision,
      });
      setDoctor(body.data);
      setEditingDoctor(false);
      setDoctorNote('');
    } catch (err) {
      doctorSent.current = false;
      if (err.status === 404) {
        setDoctorDead(true);
        setDoctorNote('Эту карточку уже удалили.');
        return;
      }
      if (err.status === 409 && err.code === 'STALE_REVISION') {
        try {
          const fresh = await getJson(`/api/doctors/${id}`);
          setDoctor(fresh.data);
          setDoctorForm((current) => mergeUntouched(current, doctorFields(fresh.data), doctorTouched));
          setDoctorRevision(Number(fresh.data.revision) || 0);
          setDoctorNote('Запись уже изменена. Незатронутые поля взяты с сервера, ваши правки остались. Сохраните ещё раз.');
        } catch (readErr) {
          fail('Карточка не сохранена', readErr);
        }
        return;
      }
      fail('Карточка не сохранена', err);
    }
  }

  async function removeDoctor() {
    if (!window.confirm('Удалить карточку врача?')) return;
    try {
      await sendJson('DELETE', `/api/doctors/${id}`);
      navigate('/catalog');
    } catch (err) {
      fail('Карточка не удалена', err);
    }
  }

  async function submitReview(event) {
    event.preventDefault();
    const errors = validateReview(reviewForm, limits);
    if (errors.length) {
      showError('Отзыв не отправлен', errors, 'Код 400');
      return;
    }
    try {
      await postJson('/api/reviews', {
        doctorId: Number(id),
        author: collapseSpaces(reviewForm.author),
        rating: String(reviewForm.rating).trim(),
        comment: String(reviewForm.comment).trim(),
      });
      setReviewForm({ author: '', rating: '', comment: '' });
      await loadCard();
    } catch (err) {
      fail('Отзыв не принят', err);
    }
  }

  async function submitConsult(event) {
    event.preventDefault();
    const errors = validateConsultation(consultForm, limits, consultations);
    if (errors.length) {
      showError('Консультация не назначена', errors, errors.some((item) => item.includes('интервал')) ? 'Код 409' : 'Код 400');
      return;
    }
    try {
      await postJson('/api/consultations', {
        doctorId: Number(id),
        patientName: collapseSpaces(consultForm.patientName),
        date: consultForm.date.trim(),
        startTime: consultForm.startTime.trim(),
        endTime: consultForm.endTime.trim(),
        format: consultForm.format,
        price: String(consultForm.price).trim().replace(',', '.'),
        status: 'scheduled',
      });
      setConsultForm({ patientName: '', date: '', startTime: '', endTime: '', format: 'video', price: '' });
      await loadCard();
    } catch (err) {
      fail('Консультация не принята', err);
    }
  }

  function openConsultEdit(item) {
    consultTouched.current = new Set();
    consultSent.current = false;
    setEditConsult({
      id: item.id,
      revision: Number(item.revision) || 0,
      originalDate: item.date,
      originalStart: item.startTime,
      form: consultFields(item),
      note: '',
      dead: false,
    });
  }

  async function saveConsult(event) {
    event.preventDefault();
    if (!editConsult || editConsult.dead || consultSent.current) return;
    const others = consultations.filter((item) => item.id !== editConsult.id && item.status !== 'cancelled');
    const errors = validateConsultation(editConsult.form, limits, others, {
      editing: true,
      originalDate: editConsult.originalDate,
      originalStart: editConsult.originalStart,
    });
    if (errors.length) {
      showError('Консультация не сохранена', errors, 'Код 400');
      return;
    }
    if (!window.confirm('Сохранить консультацию?')) return;
    consultSent.current = true;
    try {
      await sendJson('PUT', `/api/consultations/${editConsult.id}`, {
        doctorId: Number(id),
        patientName: collapseSpaces(editConsult.form.patientName),
        date: editConsult.form.date.trim(),
        startTime: editConsult.form.startTime.trim(),
        endTime: editConsult.form.endTime.trim(),
        format: editConsult.form.format,
        price: String(editConsult.form.price).trim().replace(',', '.'),
        status: editConsult.form.status,
        revision: editConsult.revision,
      });
      setEditConsult(null);
      await loadCard();
    } catch (err) {
      consultSent.current = false;
      if (err.status === 404) {
        setEditConsult((current) => ({ ...current, dead: true, note: 'Эту консультацию уже удалили.' }));
        return;
      }
      if (err.status === 409 && err.code === 'STALE_REVISION') {
        try {
          const fresh = await getJson(`/api/consultations/${editConsult.id}`);
          setEditConsult((current) => ({
            ...current,
            form: mergeUntouched(current.form, consultFields(fresh.data), consultTouched),
            revision: Number(fresh.data.revision) || 0,
            note: 'Запись уже изменена. Незатронутые поля взяты с сервера, ваши правки остались. Сохраните ещё раз.',
          }));
        } catch (readErr) {
          fail('Консультация не сохранена', readErr);
        }
        return;
      }
      fail('Консультация не сохранена', err);
    }
  }

  async function removeConsult(itemId) {
    if (!window.confirm('Удалить консультацию?')) return;
    try {
      await sendJson('DELETE', `/api/consultations/${itemId}`);
      if (editConsult?.id === itemId) setEditConsult(null);
      await loadCard();
    } catch (err) {
      fail('Консультация не удалена', err);
    }
  }

  async function removeReview(itemId) {
    if (!window.confirm('Удалить отзыв?')) return;
    try {
      await sendJson('DELETE', `/api/reviews/${itemId}`);
      await loadCard();
    } catch (err) {
      fail('Отзыв не удалён', err);
    }
  }

  return (
    <article className="card detail">
      <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>Назад</button>
      {!doctor && <p className="hint">Загружаем карточку…</p>}
      {doctor && (
        <>
          <p className="eyebrow">{doctor.specialty}</p>
          <h1>{doctor.fullName}</h1>
          <p className="lead">{doctor.about}</p>
          <dl className="facts">
            <div><dt>Стаж</dt><dd>{doctor.experienceYears} {yearsWord(doctor.experienceYears)}</dd></div>
            <div><dt>Час приёма</dt><dd>{doctor.pricePerHour} BYN</dd></div>
            <div><dt>Рейтинг</dt><dd>{Number(doctor.rating) ? Number(doctor.rating).toFixed(1) : 'нет оценок'}</dd></div>
            <div><dt>Номер</dt><dd>{doctor.id}</dd></div>
          </dl>
          {isAdmin && (
            <p className="actions">
              <button className="btn" type="button" onClick={openDoctorEdit}>Править карточку</button>
              <button className="btn btn-ghost" type="button" onClick={removeDoctor}>Удалить карточку</button>
            </p>
          )}
          {editingDoctor && doctorForm && (
            <form onSubmit={saveDoctor}>
              {doctorNote && <p className="errors">{doctorNote}</p>}
              <label>
                ФИО
                <input
                  type="text"
                  autoComplete="name"
                  spellCheck="false"
                  maxLength={limits.MAX_FULL_NAME}
                  value={doctorForm.fullName}
                  onChange={(event) => markDoctor('fullName', event.target.value)}
                />
              </label>
              <label>
                Специализация
                <input
                  type="text"
                  autoComplete="off"
                  maxLength={limits.MAX_SPECIALTY}
                  value={doctorForm.specialty}
                  onChange={(event) => markDoctor('specialty', event.target.value)}
                />
              </label>
              <div className="split">
                <label>
                  Стаж, лет
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={experienceMax}
                    value={doctorForm.experienceYears}
                    onChange={(event) => markDoctor('experienceYears', event.target.value)}
                  />
                </label>
                <label>
                  Стоимость часа, BYN
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={priceMax}
                    value={doctorForm.pricePerHour}
                    onChange={(event) => markDoctor('pricePerHour', event.target.value)}
                  />
                </label>
              </div>
              <label>
                О враче
                <textarea
                  rows={4}
                  maxLength={limits.MAX_ABOUT}
                  value={doctorForm.about}
                  onChange={(event) => markDoctor('about', event.target.value)}
                />
              </label>
              <button className="btn" type="submit" disabled={doctorDead}>Сохранить карточку</button>
            </form>
          )}

          <h2>Консультации</h2>
          {consultations.length === 0 && <p className="hint">Записей пока нет.</p>}
          {consultations.map((item) => (
            <section key={item.id} className="card">
              <p>{item.patientName} · {item.date} {item.startTime}–{item.endTime}</p>
              <p className="meta">{FORMAT[item.format] || item.format} · {STATUS[item.status] || item.status} · {item.price} BYN</p>
              {isAdmin && (
                <p className="actions">
                  <button className="btn" type="button" onClick={() => openConsultEdit(item)}>Править</button>
                  <button className="btn btn-ghost" type="button" onClick={() => removeConsult(item.id)}>Удалить</button>
                </p>
              )}
            </section>
          ))}
          {isAdmin && editConsult && (
            <form onSubmit={saveConsult}>
              <h2>Правка консультации</h2>
              {editConsult.note && <p className="errors">{editConsult.note}</p>}
              <label>
                Имя пациента
                <input
                  type="text"
                  autoComplete="name"
                  spellCheck="false"
                  maxLength={limits.MAX_PATIENT_NAME}
                  value={editConsult.form.patientName}
                  onChange={(event) => markConsult('patientName', event.target.value)}
                />
              </label>
              <div className="split">
                <label>
                  Дата
                  <input type="date" value={editConsult.form.date} onChange={(event) => markConsult('date', event.target.value)} />
                </label>
                <label>
                  Статус
                  <select value={editConsult.form.status} onChange={(event) => markConsult('status', event.target.value)}>
                    <option value="scheduled">назначена</option>
                    <option value="completed">завершена</option>
                    <option value="cancelled">отменена</option>
                  </select>
                </label>
              </div>
              <div className="split">
                <label>
                  Начало
                  <input type="time" step="60" value={editConsult.form.startTime} onChange={(event) => markConsult('startTime', event.target.value)} />
                </label>
                <label>
                  Окончание
                  <input type="time" step="60" value={editConsult.form.endTime} onChange={(event) => markConsult('endTime', event.target.value)} />
                </label>
              </div>
              <div className="split">
                <label>
                  Формат
                  <select value={editConsult.form.format} onChange={(event) => markConsult('format', event.target.value)}>
                    <option value="video">видео</option>
                    <option value="chat">чат</option>
                  </select>
                </label>
                <label>
                  Стоимость
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={priceMax}
                    value={editConsult.form.price}
                    onChange={(event) => markConsult('price', event.target.value)}
                  />
                </label>
              </div>
              <button className="btn" type="submit" disabled={editConsult.dead}>Сохранить консультацию</button>
            </form>
          )}
          {canWrite && (
            <form onSubmit={submitConsult}>
              <h2>Назначить консультацию</h2>
              <label>
                Имя пациента
                <input
                  type="text"
                  autoComplete="name"
                  spellCheck="false"
                  maxLength={limits.MAX_PATIENT_NAME}
                  value={consultForm.patientName}
                  onChange={(event) => setConsultForm({
                    ...consultForm,
                    patientName: sanitizeInput('fullName', event.target.value, limits.MAX_PATIENT_NAME),
                  })}
                />
              </label>
              <div className="split">
                <label>
                  Дата
                  <input
                    type="date"
                    min={today}
                    max={horizon}
                    value={consultForm.date}
                    onChange={(event) => setConsultForm({ ...consultForm, date: sanitizeInput('date', event.target.value, 10) })}
                  />
                </label>
                <label>
                  Стоимость, BYN
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={priceMax}
                    value={consultForm.price}
                    onChange={(event) => setConsultForm({
                      ...consultForm,
                      price: sanitizeInput('price', event.target.value, priceMax),
                    })}
                  />
                </label>
              </div>
              <div className="split">
                <label>
                  Начало
                  <input
                    type="time"
                    step="60"
                    value={consultForm.startTime}
                    onChange={(event) => setConsultForm({ ...consultForm, startTime: sanitizeInput('clock', event.target.value, 5) })}
                  />
                </label>
                <label>
                  Окончание
                  <input
                    type="time"
                    step="60"
                    value={consultForm.endTime}
                    onChange={(event) => setConsultForm({ ...consultForm, endTime: sanitizeInput('clock', event.target.value, 5) })}
                  />
                </label>
              </div>
              <label>
                Формат
                <select value={consultForm.format} onChange={(event) => setConsultForm({ ...consultForm, format: event.target.value })}>
                  <option value="video">видео</option>
                  <option value="chat">чат</option>
                </select>
              </label>
              <p className="hint">Дата выбирается в календаре, с {today} по {horizon}. Время — в поле часов, без свободного набора.</p>
              <button className="btn" type="submit">Записаться</button>
            </form>
          )}

          <h2>Отзывы</h2>
          {reviews.length === 0 && <p className="hint">Отзывов пока нет.</p>}
          {reviews.map((item) => (
            <section key={item.id} className="card">
              <p>{item.author} · {item.rating}</p>
              <p>{item.comment}</p>
              {isAdmin && (
                <button className="btn btn-ghost" type="button" onClick={() => removeReview(item.id)}>Удалить отзыв</button>
              )}
            </section>
          ))}
          {canWrite && (
            <form onSubmit={submitReview}>
              <h2>Оставить отзыв</h2>
              <label>
                Автор
                <input
                  type="text"
                  autoComplete="name"
                  spellCheck="false"
                  maxLength={limits.MAX_AUTHOR}
                  value={reviewForm.author}
                  onChange={(event) => setReviewForm({
                    ...reviewForm,
                    author: sanitizeInput('fullName', event.target.value, limits.MAX_AUTHOR),
                  })}
                />
              </label>
              <label>
                Оценка, от {limits.MIN_RATING} до {limits.MAX_RATING}
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={ratingMax}
                  value={reviewForm.rating}
                  onChange={(event) => setReviewForm({
                    ...reviewForm,
                    rating: sanitizeInput('digits', event.target.value, ratingMax),
                  })}
                />
              </label>
              <label>
                Комментарий
                <textarea
                  rows={3}
                  maxLength={limits.MAX_COMMENT}
                  value={reviewForm.comment}
                  onChange={(event) => setReviewForm({
                    ...reviewForm,
                    comment: sanitizeInput('comment', event.target.value, limits.MAX_COMMENT),
                  })}
                />
              </label>
              <button className="btn" type="submit">Отправить отзыв</button>
            </form>
          )}
          <p><Link to="/catalog">Ко всем врачам</Link></p>
        </>
      )}
    </article>
  );
}
