import { createContext, useContext, useEffect, useReducer } from 'react';

const AppointmentsStateContext = createContext(null);
const AppointmentsDispatchContext = createContext(null);
const STORAGE_KEY = 'mc_appointments';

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
              ? { ...item, hours: Math.min(8, item.hours + 1) }
              : item
          )),
        };
      }
      return {
        items: [
          ...state.items,
          {
            doctorId: doctor.id,
            doctorName: doctor.fullName,
            specialty: doctor.specialty,
            pricePerHour: doctor.pricePerHour,
            hours: 1,
          },
        ],
      };
    }
    case 'REMOVE_ITEM':
      return { items: state.items.filter((item) => item.doctorId !== action.doctorId) };
    case 'SET_HOURS': {
      const hours = Math.max(1, Math.min(8, Number(action.hours) || 1));
      return {
        items: state.items.map((item) => (
          item.doctorId === action.doctorId ? { ...item, hours } : item
        )),
      };
    }
    case 'CLEAR':
      return { items: [] };
    default:
      return state;
  }
}

export function AppointmentsProvider({ children }) {
  const [state, dispatch] = useReducer(appointmentsReducer, undefined, initAppointments);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  return (
    <AppointmentsDispatchContext.Provider value={dispatch}>
      <AppointmentsStateContext.Provider value={state}>
        {children}
      </AppointmentsStateContext.Provider>
    </AppointmentsDispatchContext.Provider>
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
