import { closeSession, openRoleSession, postJson } from './api';

const KEY = 'mc_user';

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

function remember(user) {
  localStorage.setItem(KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('mc-auth'));
  return user;
}

export async function registerPatient(email, password) {
  return postJson('/api/auth/register', { email, password });
}

export async function loginPatient(email, password) {
  const body = await postJson('/api/auth/login', { email, password });
  return remember({
    name: body.data.email,
    email: body.data.email,
    role: 'patient',
  });
}

export async function loginRole(role) {
  const body = await openRoleSession(role);
  return remember({
    name: body.data.name,
    email: body.data.email,
    role: body.data.role,
  });
}

export async function logout() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('mc-auth'));
  await closeSession();
}
