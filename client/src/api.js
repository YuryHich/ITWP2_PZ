export async function getJson(url) {
  const response = await fetch(url);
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

export async function getLimits() {
  try {
    return await getJson('/config/validation');
  } catch {
    return null;
  }
}
