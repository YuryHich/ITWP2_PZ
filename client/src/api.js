async function readBody(response) {
  return response.json().catch(() => ({}));
}

function throwFrom(response, body) {
  const details = body.error?.details;
  const message = body.error?.message || 'Ошибка запроса';
  const error = new Error(Array.isArray(details) && details.length ? `${message}: ${details.join('; ')}` : message);
  error.status = response.status;
  error.code = body.error?.code;
  error.details = details;
  throw error;
}

export async function sendJson(method, url, payload) {
  const response = await fetch(url, {
    method,
    credentials: 'include',
    headers: payload === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  if (response.status === 204) return null;
  const body = await readBody(response);
  if (!response.ok) throwFrom(response, body);
  return body;
}

export async function getJson(url) {
  return sendJson('GET', url);
}

export async function postJson(url, payload) {
  return sendJson('POST', url, payload);
}

export async function closeSession() {
  await fetch('/api/session', { method: 'DELETE', credentials: 'include' });
}

export async function openRoleSession(role) {
  const response = await fetch(`/api/session?auth=${encodeURIComponent(role)}`, { credentials: 'include' });
  const body = await readBody(response);
  if (!response.ok) throwFrom(response, body);
  return body;
}

export async function getLimits() {
  try {
    return await getJson('/config/validation');
  } catch {
    return null;
  }
}
