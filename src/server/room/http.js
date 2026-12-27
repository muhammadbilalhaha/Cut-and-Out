import { RoomError, ensure } from './errors.js';
import { normalizeCode, validCode } from './identity.js';

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' },
  });
}
export function tokenFrom(request) {
  const value = request.headers.get('authorization') ?? '';
  return value.startsWith('Bearer ') ? value.slice(7) : '';
}
export function codeFrom(value) {
  const code = normalizeCode(value);
  ensure(validCode(code), 'Enter a valid six-character room code.');
  return code;
}
export async function bodyFrom(request) {
  try {
    const raw = await request.text();
    ensure(raw.length <= 4096, 'Request too large.', 413);
    const data = JSON.parse(raw);
    ensure(data && typeof data === 'object' && !Array.isArray(data), 'Invalid request.');
    return data;
  } catch (error) {
    if (error instanceof RoomError) throw error;
    throw new RoomError('Invalid request.');
  }
}
export async function handle(action) {
  try { return json(await action()); }
  catch (error) {
    if (error instanceof RoomError) return json({ error: error.message }, error.status);
    const message = String(error?.message || '');
    if (/^(Choose |Enter |Only |A round |At least |Too many |It is not |That symbol |That display |This room |You |Board limit |Connect a private)/.test(message))
      return json({ error: message }, message.startsWith('Connect') ? 503 : 400);
    console.error('[Cut & Out] Room storage request failed:', error?.name || 'Error');
    return json({ error: 'Unable to reach room storage. Please retry. If this persists, check the free storage quota.' }, 503);
  }
}
