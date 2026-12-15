import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getJson } from '../api';
import { displayName, logout, useAuthUser } from '../auth';
import { useErrorModal } from '../components/ErrorModal';
import { usePreferences } from '../context/PreferencesContext';
import {
  removeConsultation,
  updateSlot,
  useAppointmentsDispatch,
  useAppointmentsState,
  useAppointmentLimits,
} from '../context/AppointmentsContext';
import {
  codeLabel,
  explainError,
  issueText,
  sanitizeInput,
  validateConsultation,
} from '../formChecks';

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthUser();
  const { t } = usePreferences();
  const { items } = useAppointmentsState();
  const dispatch = useAppointmentsDispatch();
  const limits = useAppointmentLimits();
  const { showError } = useErrorModal();
  const [edit, setEdit] = useState(null);
  const [notice, setNotice] = useState(false);
  const touched = useRef(new Set());
  const saving = useRef(false);
  const admin = user?.role === 'admin';
  const who = displayName(user, t);
  const total = items.reduce((sum, item) => sum + Number(item.price || 0), 0);

  useEffect(() => {
    if (!edit) return undefined;
    const timer = setInterval(() => {
      if (document.hidden || saving.current) return;
      getJson(`/api/consultations/${edit.id}`)
        .then((body) => {
          setEdit((current) => {
            if (!current || !body.data || body.data.revision === current.revision) return current;
            setNotice(true);
            const next = { ...current, revision: body.data.revision };
            ['date', 'startTime', 'endTime'].forEach((key) => {
              if (!touched.current.has(key)) next[key] = body.data[key];
            });
            return next;
          });
        })
        .catch((err) => {
          if (err.status === 404) setEdit((current) => (current ? { ...current, missing: true } : current));
        });
    }, 4000);
    return () => clearInterval(timer);
  }, [edit && edit.id]);

  function onLogout() {
    logout().then(() => navigate('/', { replace: true }));
  }

  function open(item) {
    touched.current = new Set();
    setNotice(false);
    setEdit({
      id: item.id,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      patientName: item.patientName,
      format: item.format,
      price: String(item.price),
      status: item.status,
      revision: item.revision,
      originalDate: item.date,
      originalStart: item.startTime,
    });
  }

  function mark(field, value) {
    touched.current.add(field);
    const next = field === 'date' ? sanitizeInput('date', value, 10) : sanitizeInput('clock', value, 5);
    setEdit((current) => (current ? { ...current, [field]: next } : current));
  }

  async function save(event) {
    event.preventDefault();
    if (!edit || edit.missing || saving.current) return;
    const issues = validateConsultation(edit, limits, {
      keepSlot: true,
      originalDate: edit.originalDate,
      originalStart: edit.originalStart,
    });
    if (issues.length) {
      showError(t.notSaved, issueText(t, issues), codeLabel(t, 400));
      return;
    }
    saving.current = true;
    try {
      await dispatch(updateSlot(edit.id, {
        date: edit.date,
        startTime: edit.startTime,
        endTime: edit.endTime,
        revision: edit.revision,
      }));
      setEdit(null);
      setNotice(false);
    } catch (err) {
      if (err.code === 'STALE_REVISION') {
        const fresh = await getJson(`/api/consultations/${edit.id}`);
        setEdit((current) => {
          if (!current || !fresh.data) return current;
          const next = { ...current, revision: fresh.data.revision };
          ['date', 'startTime', 'endTime'].forEach((key) => {
            if (!touched.current.has(key)) next[key] = fresh.data[key];
          });
          return next;
        });
        setNotice(true);
      }
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    } finally {
      saving.current = false;
    }
  }

  async function remove(id) {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await dispatch(removeConsultation(id));
      if (edit && edit.id === id) setEdit(null);
    } catch (err) {
      showError(t.notSaved, [explainError(t, err)], codeLabel(t, err.status));
    }
  }

  return (
    <section className="card prose">
      <p className="eyebrow">{t.dashboard}</p>
      <h1>{t.hello}, {who}</h1>

      <details className="drill" open>
        <summary>{t.drilling}</summary>
        <pre className="tree">{`App
 └ Header          ${t.drillRecv}
    └ Navigation   ${t.drillRecv}
       └ UserMenu  ${t.drillRecv}
          └ UserAvatar  ${t.drillShows} «${who}»`}</pre>
        <p>{t.drillNote}</p>
      </details>

      <h2>{t.appointments}</h2>
      <p>{admin ? t.dashboardAdmin : t.dashboardUser}</p>
      {items.length === 0 && <p>{t.empty}</p>}
      {items.length > 0 && (
        <ul className="appointments">
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.doctorName || item.patientName}</strong>
                <span>{item.date} {item.startTime}–{item.endTime} · {t[item.format] || item.format} · {t[item.status] || item.status} · {item.price} BYN</span>
              </div>
              {admin && (
                <p className="actions">
                  <button className="btn btn-ghost" type="button" onClick={() => open(item)}>{t.edit}</button>
                  <button className="btn btn-ghost" type="button" onClick={() => remove(item.id)}>{t.remove}</button>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {admin && edit && (
        <form onSubmit={save} noValidate>
          {notice && <p className="hint">{t.stale}</p>}
          <label>
            {t.date}
            <input type="date" value={edit.date} onChange={(event) => mark('date', event.target.value)} />
          </label>
          <div className="split">
            <label>
              {t.start}
              <input type="time" step="60" value={edit.startTime} onChange={(event) => mark('startTime', event.target.value)} />
            </label>
            <label>
              {t.end}
              <input type="time" step="60" value={edit.endTime} onChange={(event) => mark('endTime', event.target.value)} />
            </label>
          </div>
          <p className="actions">
            <button className="btn" type="submit" disabled={edit.missing}>{t.save}</button>
            <button className="btn btn-ghost" type="button" onClick={() => setEdit(null)}>{t.cancelEdit}</button>
          </p>
        </form>
      )}
      <p className="total">{t.total}: {total} BYN</p>
      <p className="actions">
        <button className="btn btn-ghost" type="button" onClick={onLogout}>{t.logout}</button>
      </p>
    </section>
  );
}
