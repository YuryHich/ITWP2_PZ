import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { getLimits } from '../api';

const AppointmentsStateContext = createContext(null);
const AppointmentsDispatchContext = createContext(null);
const AppointmentsLimitsContext = createContext({ MIN_HOURS: 1, MAX_HOURS: 8, MAX_APPOINTMENTS: 20 });
const STORAGE_KEY = 'mc_appointments';

let hourLimits = { MIN_HOURS: 1, MAX_HOURS: 8, MAX_APPOINTMENTS: 20 };

export function setHourLimits(next) {
  hourLimits = {
    MIN_HOURS: Number(next.MIN_HOURS) || 1,
    MAX_HOURS: Number(next.MAX_HOURS) || 8,
    MAX_APPOINTMENTS: Number(next.MAX_APPOINTMENTS) || 20,
  };
}

function clampHours(value) {
  const num = Number(value);
  const fallback = hourLimits.MIN_HOURS;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(hourLimits.MIN_HOURS, Math.min(hourLimits.MAX_HOURS, num));
}

export const addItem = (doctor) => ({ type: 'ADD_ITEM', doctor });
export const removeItem = (doctorId) => ({ type: 'REMOVE_ITEM', doctorId });
export const setHours = (doctorId, hours) => ({ type: 'SET_HOURS', doctorId, hours });
export const clearAppointments = () => ({ type: 'CLEAR' });

function initAppointments() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '');
    if (raw && Array.isArray(raw.items)) return raw;
  } catch {
    /* при первом запуске хранилище пустое */
  }
  return { items: [] };
}

export function appointmentsReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM': {
      const doctor = action.doctor;
      const existing = state.items.find((item) => item.doctorId === doctor.id);
      if (existing) {
        return {
          items: state.items.map((item) => (
            item.doctorId === doctor.id
              ? { ...item, hours: clampHours(item.hours + 1) }
              : item
          )),
        };
      }
      if (state.items.length >= hourLimits.MAX_APPOINTMENTS) {
        return { ...state, rejected: 'MAX_APPOINTMENTS' };
      }
      return {
        items: [
          ...state.items,
          {
            doctorId: doctor.id,
            doctorName: doctor.fullName,
            specialty: doctor.specialty,
            pricePerHour: doctor.pricePerHour,
            hours: hourLimits.MIN_HOURS,
          },
        ],
        rejected: null,
      };
    }
    case 'REMOVE_ITEM':
      return { items: state.items.filter((item) => item.doctorId !== action.doctorId), rejected: null };
    case 'SET_HOURS': {
      const hours = clampHours(action.hours);
      return {
        items: state.items.map((item) => (
          item.doctorId === action.doctorId ? { ...item, hours } : item
        )),
        rejected: null,
      };
    }
    case 'CLEAR':
      return { items: [], rejected: null };
    default:
      return state;
  }
}

export function AppointmentsProvider({ children }) {
  const [state, dispatch] = useReducer(appointmentsReducer, undefined, initAppointments);
  const [limits, setLimits] = useState(hourLimits);

  useEffect(() => {
    getLimits().then((next) => {
      if (!next) return;
      setHourLimits(next);
      setLimits({ ...hourLimits });
    });
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: state.items }));
  }, [state]);

  return (
    <AppointmentsLimitsContext.Provider value={limits}>
      <AppointmentsDispatchContext.Provider value={dispatch}>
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
