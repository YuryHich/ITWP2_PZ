function request(url, options) {
  return fetch(url, { credentials: 'include', ...options });
}

export async function getJson(url) {
  const response = await request(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = body.error?.details;
    const message = body.error?.message || 'Ошибка запроса';
    const error = new Error(Array.isArray(details) && details.length ? `${message}: ${details.join('; ')}` : message);
    error.status = response.status;
    error.details = details;
    throw error;
  }
  return body;
}

export async function sendJson(url, method, payload) {
  const response = await request(url, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: payload == null ? undefined : JSON.stringify(payload),
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = body.error?.details;
    const message = body.error?.message || 'Ошибка запроса';
    const error = new Error(Array.isArray(details) && details.length ? `${message}: ${details.join('; ')}` : message);
    error.status = response.status;
    error.details = details;
    throw error;
  }
  return body;
}

export async function openSession() {
  await request('/api/session');
}

export async function closeSession() {
  await request('/api/session', { method: 'DELETE' });
}

export async function getLimits() {
  try {
    return await getJson('/config/validation');
  } catch {
    return null;
  }
}
