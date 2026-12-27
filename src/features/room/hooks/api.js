export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}
export async function api(path, { token, body, signal } = {}) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store', signal,
  });
  let data;
  try { data = await response.json(); } catch { throw new ApiError('Server is unavailable. Try again.', response.status); }
  if (!response.ok) throw new ApiError(data.error || 'Request failed.', response.status);
  return data;
}
export const sessionKey = code => `cutout-session:${code}`;
export const savedName = () => typeof window !== 'undefined' ? localStorage.getItem('cutout-name') || '' : '';
export function rememberSession(result, name) {
  localStorage.setItem('cutout-name', name.trim());
  sessionStorage.setItem(sessionKey(result.room.code), result.token);
}
