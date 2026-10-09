import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { getLimits, getJson, sendJson } from '../api';

const AppointmentsStateContext = createContext(null);
const AppointmentsDispatchContext = createContext(null);
const AppointmentsLimitsContext = createContext({ MIN_HOURS: 1, MAX_HOURS: 8, MAX_APPOINTMENTS: 20 });

let hourLimits = { MIN_HOURS: 1, MAX_HOURS: 8, MAX_APPOINTMENTS: 20 };

export function setHourLimits(next) {
  hourLimits = {
    MIN_HOURS: Number(next.MIN_HOURS) || 1,
    MAX_HOURS: Number(next.MAX_HOURS) || 8,
    MAX_APPOINTMENTS: Number(next.MAX_APPOINTMENTS) || 20,
  };
}

export const addItem = (doctor) => ({ type: 'ADD_ITEM', doctor });
export const removeItem = (id) => ({ type: 'REMOVE_ITEM', id });
export const setHours = (id, hours) => ({ type: 'SET_HOURS', id, hours });
export const clearAppointments = () => ({ type: 'CLEAR' });

function appointmentsReducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { items: action.items || [], rejected: null };
    case 'REJECT':
      return { ...state, rejected: action.reason || 'ERROR' };
    default:
      return state;
  }
}

export function AppointmentsProvider({ children }) {
  const [state, dispatch] = useReducer(appointmentsReducer, { items: [], rejected: null });
  const [limits, setLimits] = useState(hourLimits);

  async function reload() {
    const body = await getJson('/api/appointments');
    dispatch({ type: 'HYDRATE', items: body.data || [] });
  }

  useEffect(() => {
    getLimits().then((next) => {
      if (!next) return;
      setHourLimits(next);
      setLimits({ ...hourLimits });
    });
    reload().catch(() => dispatch({ type: 'HYDRATE', items: [] }));
  }, []);

  async function run(action) {
    try {
      if (action.type === 'ADD_ITEM') {
        const body = await sendJson('/api/appointments', 'POST', { doctorId: action.doctor.id });
        dispatch({ type: 'HYDRATE', items: body.data || [] });
        return;
      }
      if (action.type === 'REMOVE_ITEM') {
        await sendJson(`/api/appointments/${action.id}`, 'DELETE');
        await reload();
        return;
      }
      if (action.type === 'SET_HOURS') {
        const body = await sendJson(`/api/appointments/${action.id}`, 'PATCH', { hours: action.hours });
        dispatch({ type: 'HYDRATE', items: body.data || [] });
        return;
      }
      if (action.type === 'CLEAR') {
        await sendJson('/api/appointments', 'DELETE');
        dispatch({ type: 'HYDRATE', items: [] });
      }
    } catch (err) {
      dispatch({ type: 'REJECT', reason: err.message });
      throw err;
    }
  }

  return (
    <AppointmentsLimitsContext.Provider value={limits}>
      <AppointmentsDispatchContext.Provider value={run}>
        <AppointmentsStateContext.Provider value={state}>
          {children}
        </AppointmentsStateContext.Provider>
      </AppointmentsDispatchContext.Provider>
    </AppointmentsLimitsContext.Provider>
  );
}

export function useAppointmentsState() {
  const value = useContext(AppointmentsStateContext);
  if (!value) throw new Error('useAppointmentsState вызван вне провайдера');
  return value;
}

export function useAppointmentsDispatch() {
  const value = useContext(AppointmentsDispatchContext);
  if (!value) throw new Error('useAppointmentsDispatch вызван вне провайдера');
  return value;
}

export function useAppointmentLimits() {
  return useContext(AppointmentsLimitsContext);
}
