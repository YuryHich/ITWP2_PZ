export async function getJson(url) {
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error?.message || 'Ошибка запроса');
    error.status = response.status;
    throw error;
  }
  return body;
}
