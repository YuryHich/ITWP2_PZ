const KEY = 'mc_user';

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

export function login(name) {
  const user = { name: name.trim() || 'Анна Соколова' };
  localStorage.setItem(KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('mc-auth'));
  return user;
}

export function logout() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('mc-auth'));
}
