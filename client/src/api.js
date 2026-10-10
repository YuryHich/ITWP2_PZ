async function readBody(response) {
  return response.json().catch(() => ({}));
}

function throwFrom(response, body) {
  const details = body.error?.details;
  const message = body.error?.message || 'Ошибка запроса';
  const error = new Error(Array.isArray(details) && details.length ? `${message}: ${details.join('; ')}` : message);
  error.status = response.status;
  error.details = details;
  throw error;
}

export async function getJson(url) {
  const response = await fetch(url, { credentials: 'include' });
  const body = await readBody(response);
  if (!response.ok) throwFrom(response, body);
  return body;
}

export async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await readBody(response);
  if (!response.ok) throwFrom(response, body);
  return body;
}

export async function openSession() {
  await fetch('/api/session', { credentials: 'include' });
}

export async function closeSession() {
  await fetch('/api/session', { method: 'DELETE', credentials: 'include' });
}

export async function getLimits() {
  try {
    return await getJson('/config/validation');
  } catch {
    return null;
  }
}
