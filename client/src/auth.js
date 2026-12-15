import { useEffect, useState } from 'react';
import { getJson, sendJson } from './api';
import { SESSION_MARK, hmacHex } from './sealed';

const USER_KEY = 'mc_user';

let memory = null;

export function getUser() {
  return memory;
}

export function displayName(user, t) {
  if (!user) return t.guest;
  return user.email || user.name || t.guest;
}

function publish() {
  window.dispatchEvent(new Event('mc-auth'));
}

async function remember() {
  localStorage.setItem(USER_KEY, await hmacHex(SESSION_MARK));
  localStorage.removeItem(await hmacHex('key:session'));
}

export async function hydrate() {
  try {
    const body = await getJson('/api/session');
    memory = body.data;
    await remember();
  } catch {
    memory = null;
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(await hmacHex('key:session'));
  }
  publish();
  return memory;
}

export async function registerPatient(email, password) {
  const body = await sendJson('/api/auth/register', 'POST', { email, password });
  return body.data;
}

export async function loginPatient(email, password) {
  const body = await sendJson('/api/auth/login', 'POST', { email, password });
  memory = body.data;
  await remember();
  publish();
  return memory;
}

export async function logout() {
  memory = null;
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(await hmacHex('key:session'));
  try {
    await sendJson('/api/session', 'DELETE');
  } finally {
    publish();
  }
}

export function useAuthUser() {
  const [user, setUser] = useState(getUser);
  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('mc-auth', sync);
    return () => window.removeEventListener('mc-auth', sync);
  }, []);
  return user;
}

export function AuthGate({ children }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    hydrate().finally(() => setReady(true));
  }, []);
  if (!ready) return null;
  return children;
}
