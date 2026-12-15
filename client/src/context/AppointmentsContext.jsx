import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import { getJson, getLimits, sendJson } from '../api';
import { limitsOr } from '../formChecks';

const AppointmentsStateContext = createContext(null);
const AppointmentsDispatchContext = createContext(null);
const AppointmentsLimitsContext = createContext(limitsOr());

export const bookConsultation = (fields) => ({ type: 'BOOK', fields });
export const updateSlot = (id, fields) => ({ type: 'UPDATE_SLOT', id, fields });
export const removeConsultation = (id) => ({ type: 'REMOVE', id });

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
  const [limits, setLimits] = useState(limitsOr());

  async function reload() {
    const body = await getJson('/api/consultations?limit=50&withDoctor=1');
    dispatch({ type: 'HYDRATE', items: body.data || [] });
  }

  useEffect(() => {
    getLimits().then((next) => {
      if (next) setLimits(limitsOr(next));
    });
    const sync = () => {
      reload().catch(() => dispatch({ type: 'HYDRATE', items: [] }));
    };
    sync();
    window.addEventListener('mc-auth', sync);
    return () => window.removeEventListener('mc-auth', sync);
  }, []);

  async function run(action) {
    try {
      if (action.type === 'BOOK') {
        await sendJson('/api/consultations', 'POST', action.fields);
        await reload();
        return;
      }
      if (action.type === 'UPDATE_SLOT') {
        await sendJson(`/api/consultations/${action.id}`, 'PATCH', action.fields);
        await reload();
        return;
      }
      if (action.type === 'REMOVE') {
        await sendJson(`/api/consultations/${action.id}`, 'DELETE');
        await reload();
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
