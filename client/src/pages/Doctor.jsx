import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { getJson, sendJson } from '../api';
import { useAuthUser } from '../auth';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';
import { bookConsultation, updateSlot, removeConsultation, useAppointmentLimits, useAppointmentsDispatch, useAppointmentsState } from '../context/AppointmentsContext';
import {
  codeLabel,
  collapseSpaces,
  explainError,
  issueText,
  lastBookableDay,
  localToday,
  sanitizeInput,
  validateConsultation,
  validateReview,
} from '../formChecks';

const DOCTOR_FIELDS = ['fullName', 'specialty', 'experienceYears', 'pricePerHour', 'about'];

function applyFresh(current, fresh, touched, keys) {
  if (!fresh || fresh.revision === current.revision) return current;
  const next = { ...current, revision: fresh.revision };
  keys.forEach((key) => {
    if (!touched.has(key)) next[key] = fresh[key] == null ? '' : String(fresh[key]);
  });
  return next;
}

export default function Doctor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = usePreferences();
  const user = useAuthUser();
  const { showError } = useErrorModal();
  const limits = useAppointmentLimits();
  const { items } = useAppointmentsState();
  const dispatch = useAppointmentsDispatch();
  const [doctor, setDoctor] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [missing, setMissing] = useState(false);
  const [reviewForm, setReviewForm] = useState({ author: '', rating: '', comment: '' });
  const [slotForm, setSlotForm] = useState({
    patientName: '', date: '', startTime: '', endTime: '', format: 'video', price: '',
  });
  const [editing, setEditing] = useState(false);
  const [doctorForm, setDoctorForm] = useState(null);
  const [doctorNotice, setDoctorNotice] = useState(false);
  const [doctorGone, setDoctorGone] = useState(false);
  const [editConsult, setEditConsult] = useState(null);
  const [consultNotice, setConsultNotice] = useState(false);
  const doctorTouched = useRef(new Set());
  const consultTouched = useRef(new Set());
  const saving = useRef(false);
  const loggedIn = Boolean(user);
  const admin = user?.role === 'admin';
  const today = localToday();
  const horizon = lastBookableDay(limits.BOOKING_DAYS_AHEAD);
  const priceMax = String(limits.MAX_PRICE).length + 3;
  const ratingMax = String(limits.MAX_RATING).length;

  function loadAll() {
    return Promise.all([
      getJson(`/api/doctors/${id}`),
      getJson(`/api/doctors/${id}/reviews`),
      getJson(`/api/doctors/${id}/consultations`),
    ]).then(([card, reviewBody, consultBody]) => {
      setDoctor(card.data);
      setReviews(reviewBody.data || []);
      setConsultations(consultBody.data || []);
      setSlotForm((current) => ({
        ...current,
        price: current.price || String(card.data.pricePerHour),
      }));
    });
  }

  useEffect(() => {
    let ignore = false;
    setDoctor(null);
    setMissing(false);
    setEditing(false);
    loadAll().catch((err) => {
      if (ignore) return;
      if (err.status === 404 || err.status === 400) setMissing(true);
      else showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    });
    return () => { ignore = true; };
  }, [id]);

  useEffect(() => {
    if (!editing || !doctorForm) return undefined;
    const timer = setInterval(() => {
      if (document.hidden || saving.current) return;
      getJson(`/api/doctors/${id}`)
        .then((body) => {
          setDoctorForm((current) => {
            if (!current || !body.data || body.data.revision === current.revision) return current;
            setDoctorNotice(true);
            return applyFresh(current, body.data, doctorTouched.current, DOCTOR_FIELDS);
          });
        })
        .catch((err) => {
          if (err.status === 404) setDoctorGone(true);
        });
    }, 4000);
    return () => clearInterval(timer);
  }, [editing, id]);

  useEffect(() => {
    if (!editConsult) return undefined;
    const timer = setInterval(() => {
      if (document.hidden || saving.current) return;
      getJson(`/api/consultations/${editConsult.id}`)
        .then((body) => {
          setEditConsult((current) => {
            if (!current) return current;
            const fresh = body.data;
            if (!fresh || fresh.revision === current.revision) return current;
            setConsultNotice(true);
            const next = { ...current, revision: fresh.revision };
            ['patientName', 'date', 'startTime', 'endTime', 'format', 'price', 'status'].forEach((key) => {
              if (!consultTouched.current.has(key)) next[key] = key === 'price' ? String(fresh.price) : fresh[key];
            });
            return next;
          });
        })
        .catch((err) => {
          if (err.status === 404) setEditConsult((current) => (current ? { ...current, missing: true } : current));
        });
    }, 4000);
    return () => clearInterval(timer);
  }, [editConsult && editConsult.id]);

  if (missing) return <Navigate to="/missing" replace state={{ reason: 'doctor' }} />;

  function markDoctor(field, value) {
    doctorTouched.current.add(field);
    const kind = field === 'experienceYears' ? 'digits' : field === 'pricePerHour' ? 'price' : field === 'about' ? 'about' : 'fullName';
    const realKind = field === 'specialty' ? 'specialty' : kind;
    const max = field === 'experienceYears'
      ? String(limits.MAX_EXPERIENCE).length
      : field === 'pricePerHour'
        ? priceMax
        : field === 'fullName'
          ? limits.MAX_FULL_NAME
          : field === 'specialty'
            ? limits.MAX_SPECIALTY
            : limits.MAX_ABOUT;
    setDoctorForm((current) => ({ ...current, [field]: sanitizeInput(realKind, value, max) }));
  }

  function openDoctorEdit() {
    doctorTouched.current = new Set();
    setDoctorNotice(false);
    setDoctorGone(false);
    setDoctorForm({
      fullName: doctor.fullName,
      specialty: doctor.specialty,
      experienceYears: String(doctor.experienceYears),
      pricePerHour: String(doctor.pricePerHour),
      about: doctor.about || '',
      revision: doctor.revision,
    });
    setEditing(true);
  }

  async function saveDoctor(event) {
    event.preventDefault();
    if (!doctorForm || doctorGone || saving.current) return;
    const issues = validateDoctor(doctorForm, limits);
    if (issues.length) {
      showError(t.notSaved, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    saving.current = true;
    try {
      const body = await sendJson(`/api/doctors/${id}`, 'PATCH', {
        fullName: collapseSpaces(doctorForm.fullName),
        specialty: collapseSpaces(doctorForm.specialty),
        experienceYears: Number(doctorForm.experienceYears),
        pricePerHour: Number(String(doctorForm.pricePerHour).replace(',', '.')),
        about: String(doctorForm.about || '').trim(),
        revision: doctorForm.revision,
      });
      setDoctor(body.data);
      setEditing(false);
      setDoctorNotice(false);
    } catch (err) {
      if (err.code === 'STALE_REVISION') {
        const fresh = await getJson(`/api/doctors/${id}`);
        setDoctorForm((current) => applyFresh(current, fresh.data, doctorTouched.current, DOCTOR_FIELDS));
        setDoctorNotice(true);
      } else if (err.status === 404) {
        setDoctorGone(true);
      }
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    } finally {
      saving.current = false;
    }
  }

  async function removeDoctor() {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await sendJson(`/api/doctors/${id}`, 'DELETE');
      navigate('/catalog');
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  async function submitReview(event) {
    event.preventDefault();
    const issues = validateReview(reviewForm, limits);
    if (issues.length) {
      showError(t.notSaved, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    try {
      await sendJson('/api/reviews', 'POST', {
        doctorId: Number(id),
        author: collapseSpaces(reviewForm.author),
        rating: Number(reviewForm.rating),
        comment: reviewForm.comment.trim(),
      });
      setReviewForm({ author: '', rating: '', comment: '' });
      const body = await getJson(`/api/doctors/${id}/reviews`);
      setReviews(body.data || []);
      const card = await getJson(`/api/doctors/${id}`);
      setDoctor(card.data);
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  async function submitSlot(event) {
    event.preventDefault();
    if (items.length >= Number(limits.MAX_APPOINTMENTS || 3)) {
      showError(t.notSaved, [t.appointLimit.replace('{max}', String(limits.MAX_APPOINTMENTS || 3))], codeLabel(t, 400));
      return;
    }
    const issues = validateConsultation(slotForm, limits);
    if (issues.length) {
      showError(t.notSaved, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    try {
      await dispatch(bookConsultation({
        doctorId: Number(id),
        patientName: collapseSpaces(slotForm.patientName),
        date: slotForm.date,
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        format: slotForm.format,
        price: Number(String(slotForm.price).replace(',', '.')),
      }));
      setSlotForm({
        patientName: '', date: '', startTime: '', endTime: '', format: 'video', price: String(doctor.pricePerHour),
      });
      const body = await getJson(`/api/doctors/${id}/consultations`);
      setConsultations(body.data || []);
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  function openConsult(item) {
    consultTouched.current = new Set();
    setConsultNotice(false);
    setEditConsult({
      id: item.id,
      patientName: item.patientName,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      format: item.format,
      price: String(item.price),
      status: item.status,
      revision: item.revision,
      originalDate: item.date,
      originalStart: item.startTime,
    });
  }

  function markConsult(field, value) {
    consultTouched.current.add(field);
    setEditConsult((current) => {
      if (!current) return current;
      let next = value;
      if (field === 'patientName') next = sanitizeInput('patientName', value, limits.MAX_PATIENT_NAME);
      if (field === 'price') next = sanitizeInput('price', value, priceMax);
      if (field === 'date') next = sanitizeInput('date', value, 10);
      if (field === 'startTime' || field === 'endTime') next = sanitizeInput('clock', value, 5);
      return { ...current, [field]: next };
    });
  }

  async function saveConsult(event) {
    event.preventDefault();
    if (!editConsult || editConsult.missing || saving.current) return;
    const issues = validateConsultation(editConsult, limits, {
      keepSlot: true,
      originalDate: editConsult.originalDate,
      originalStart: editConsult.originalStart,
    });
    if (issues.length) {
      showError(t.notSaved, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    saving.current = true;
    try {
      await dispatch(updateSlot(editConsult.id, {
        patientName: collapseSpaces(editConsult.patientName),
        date: editConsult.date,
        startTime: editConsult.startTime,
        endTime: editConsult.endTime,
        format: editConsult.format,
        price: Number(String(editConsult.price).replace(',', '.')),
        status: editConsult.status,
        revision: editConsult.revision,
      }));
      setEditConsult(null);
      setConsultNotice(false);
      const body = await getJson(`/api/doctors/${id}/consultations`);
      setConsultations(body.data || []);
    } catch (err) {
      if (err.code === 'STALE_REVISION') {
        const fresh = await getJson(`/api/consultations/${editConsult.id}`);
        setEditConsult((current) => {
          if (!current || !fresh.data) return current;
          const next = { ...current, revision: fresh.data.revision };
          ['patientName', 'date', 'startTime', 'endTime', 'format', 'price', 'status'].forEach((key) => {
            if (!consultTouched.current.has(key)) next[key] = key === 'price' ? String(fresh.data.price) : fresh.data[key];
          });
          return next;
        });
        setConsultNotice(true);
      }
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    } finally {
      saving.current = false;
    }
  }

  async function removeConsult(consultId) {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await dispatch(removeConsultation(consultId));
      setConsultations((current) => current.filter((item) => item.id !== consultId));
      if (editConsult && editConsult.id === consultId) setEditConsult(null);
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  async function removeReview(reviewId) {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await sendJson(`/api/reviews/${reviewId}`, 'DELETE');
      setReviews((current) => current.filter((item) => item.id !== reviewId));
      const card = await getJson(`/api/doctors/${id}`);
      setDoctor(card.data);
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  return (
    <article className="card detail">
      <button className="btn btn-ghost" type="button" onClick={() => navigate(-1)}>{t.back}</button>
      {!doctor && <p className="hint">{t.loadingCard}</p>}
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
            <Link to="/catalog">{t.allDoctors}</Link>
            {admin && <button className="btn" type="button" onClick={openDoctorEdit}>{t.editDoctor}</button>}
            {admin && <button className="btn btn-ghost" type="button" onClick={removeDoctor}>{t.deleteCard}</button>}
          </p>

          {editing && doctorForm && (
            <form onSubmit={saveDoctor} noValidate>
              {doctorNotice && <p className="hint">{t.stale}</p>}
              <label>
                {t.fullName}
                <input maxLength={limits.MAX_FULL_NAME} value={doctorForm.fullName} onChange={(event) => markDoctor('fullName', event.target.value)} />
              </label>
              <label>
                {t.specialty}
                <input maxLength={limits.MAX_SPECIALTY} value={doctorForm.specialty} onChange={(event) => markDoctor('specialty', event.target.value)} />
              </label>
              <div className="split">
                <label>
                  {t.experienceYears}
                  <input inputMode="numeric" maxLength={String(limits.MAX_EXPERIENCE).length} value={doctorForm.experienceYears} onChange={(event) => markDoctor('experienceYears', event.target.value)} />
                </label>
                <label>
                  {t.pricePerHour}
                  <input inputMode="decimal" maxLength={priceMax} value={doctorForm.pricePerHour} onChange={(event) => markDoctor('pricePerHour', event.target.value)} />
                </label>
              </div>
              <label>
                {t.aboutDoctor}
                <textarea rows={4} maxLength={limits.MAX_ABOUT} value={doctorForm.about} onChange={(event) => markDoctor('about', event.target.value)} />
              </label>
              <p className="actions">
                <button className="btn" type="submit" disabled={doctorGone}>{t.save}</button>
                <button className="btn btn-ghost" type="button" onClick={() => setEditing(false)}>{t.cancelEdit}</button>
              </p>
            </form>
          )}

          <h2>{t.consultations}</h2>
          {consultations.length === 0 && <p>{t.emptyConsultations}</p>}
          <ul className="appointments">
            {consultations.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.patientName}</strong>
                  <span>{item.date} {item.startTime}–{item.endTime} · {t[item.format]} · {t[item.status]} · {item.price} BYN</span>
                </div>
                {admin && (
                  <p className="actions">
                    <button className="btn btn-ghost" type="button" onClick={() => openConsult(item)}>{t.edit}</button>
                    <button className="btn btn-ghost" type="button" onClick={() => removeConsult(item.id)}>{t.remove}</button>
                  </p>
                )}
              </li>
            ))}
          </ul>

          {admin && editConsult && (
            <form onSubmit={saveConsult} noValidate>
              {consultNotice && <p className="hint">{t.stale}</p>}
              <label>
                {t.patientName}
                <input maxLength={limits.MAX_PATIENT_NAME} value={editConsult.patientName} onChange={(event) => markConsult('patientName', event.target.value)} />
              </label>
              <div className="split">
                <label>
                  {t.date}
                  <input type="date" value={editConsult.date} onChange={(event) => markConsult('date', event.target.value)} />
                </label>
                <label>
                  {t.status}
                  <select value={editConsult.status} onChange={(event) => markConsult('status', event.target.value)}>
                    <option value="scheduled">{t.scheduled}</option>
                    <option value="completed">{t.completed}</option>
                    <option value="cancelled">{t.cancelled}</option>
                  </select>
                </label>
              </div>
              <div className="split">
                <label>
                  {t.start}
                  <input type="time" step="60" value={editConsult.startTime} onChange={(event) => markConsult('startTime', event.target.value)} />
                </label>
                <label>
                  {t.end}
                  <input type="time" step="60" value={editConsult.endTime} onChange={(event) => markConsult('endTime', event.target.value)} />
                </label>
              </div>
              <div className="split">
                <label>
                  {t.format}
                  <select value={editConsult.format} onChange={(event) => markConsult('format', event.target.value)}>
                    <option value="video">{t.video}</option>
                    <option value="chat">{t.chat}</option>
                  </select>
                </label>
                <label>
                  {t.price}
                  <input inputMode="decimal" maxLength={priceMax} value={editConsult.price} onChange={(event) => markConsult('price', event.target.value)} />
                </label>
              </div>
              <p className="actions">
                <button className="btn" type="submit" disabled={editConsult.missing}>{t.save}</button>
                <button className="btn btn-ghost" type="button" onClick={() => setEditConsult(null)}>{t.cancelEdit}</button>
              </p>
            </form>
          )}

          <h2>{t.reviews}</h2>
          {reviews.length === 0 && <p>{t.emptyReviews}</p>}
          <ul className="appointments">
            {reviews.map((item) => (
              <li key={item.id}>
                <div>
                  <strong>{item.author}</strong>
                  <span>{item.rating}/5 · {item.comment}</span>
                </div>
                {admin && (
                  <button className="btn btn-ghost" type="button" onClick={() => removeReview(item.id)}>{t.remove}</button>
                )}
              </li>
            ))}
          </ul>

          {!loggedIn && <p className="hint">{t.signInToWrite}</p>}

          {loggedIn && (
            <form onSubmit={submitReview} noValidate>
              <h2>{t.submitReview}</h2>
              <label>
                {t.author}
                <input maxLength={limits.MAX_AUTHOR} value={reviewForm.author} onChange={(event) => setReviewForm((current) => ({ ...current, author: sanitizeInput('author', event.target.value, limits.MAX_AUTHOR) }))} />
              </label>
              <label>
                {t.ratingField}
                <input inputMode="numeric" maxLength={ratingMax} value={reviewForm.rating} onChange={(event) => setReviewForm((current) => ({ ...current, rating: sanitizeInput('digits', event.target.value, ratingMax) }))} />
              </label>
              <label>
                {t.comment}
                <textarea rows={3} maxLength={limits.MAX_COMMENT} value={reviewForm.comment} onChange={(event) => setReviewForm((current) => ({ ...current, comment: sanitizeInput('comment', event.target.value, limits.MAX_COMMENT) }))} />
              </label>
              <button className="btn" type="submit">{t.submitReview}</button>
            </form>
          )}

          {loggedIn && (
            <form onSubmit={submitSlot} noValidate>
              <h2>{t.submitBooking}</h2>
              <p className="hint">{t.bookingHint.replace('{from}', today).replace('{to}', horizon)}</p>
              <label>
                {t.patientName}
                <input maxLength={limits.MAX_PATIENT_NAME} value={slotForm.patientName} onChange={(event) => setSlotForm((current) => ({ ...current, patientName: sanitizeInput('patientName', event.target.value, limits.MAX_PATIENT_NAME) }))} />
              </label>
              <label>
                {t.date}
                <input type="date" min={today} max={horizon} value={slotForm.date} onChange={(event) => setSlotForm((current) => ({ ...current, date: event.target.value }))} />
              </label>
              <div className="split">
                <label>
                  {t.start}
                  <input type="time" step="60" value={slotForm.startTime} onChange={(event) => setSlotForm((current) => ({ ...current, startTime: event.target.value.slice(0, 5) }))} />
                </label>
                <label>
                  {t.end}
                  <input type="time" step="60" value={slotForm.endTime} onChange={(event) => setSlotForm((current) => ({ ...current, endTime: event.target.value.slice(0, 5) }))} />
                </label>
              </div>
              <div className="split">
                <label>
                  {t.format}
                  <select value={slotForm.format} onChange={(event) => setSlotForm((current) => ({ ...current, format: event.target.value }))}>
                    <option value="video">{t.video}</option>
                    <option value="chat">{t.chat}</option>
                  </select>
                </label>
                <label>
                  {t.price}
                  <input inputMode="decimal" maxLength={priceMax} value={slotForm.price} onChange={(event) => setSlotForm((current) => ({ ...current, price: sanitizeInput('price', event.target.value, priceMax) }))} />
                </label>
              </div>
              <button className="btn" type="submit">{t.submitBooking}</button>
            </form>
          )}
        </>
      )}
    </article>
  );
}
