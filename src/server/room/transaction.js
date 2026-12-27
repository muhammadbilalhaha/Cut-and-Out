import { BlobPreconditionFailedError } from '@vercel/blob';
import { getStore } from '../storage/store.js';
import { clearPresence, dropSnapshot, markClosed, overlayPresence, setSnapshot } from '../storage/cache.js';
import { expired } from './model.js';
import { RoomError } from './errors.js';

export async function discardRoom(code, state, etag) {
  if (!await getStore().delete(code, etag)) return false;
  await Promise.all([markClosed(code), dropSnapshot(code), clearPresence(state)]);
  return true;
}

export async function transact(code, mutate, { initialRecord = null } = {}) {
  const store = getStore();
  for (let attempt = 0; attempt < 24; attempt++) {
    let record;
    try { record = attempt === 0 && initialRecord ? initialRecord : await store.get(code, { verifyMetadata: attempt > 0 }); }
    catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
      await new Promise(resolve => setTimeout(resolve, 20 + Math.random() * 60));
      continue;
    }
    if (!record) throw new RoomError('Room not found or expired.', 404);
    const { state, etag } = record;
    const now = Date.now();
    if (expired(state, now)) {
      if (await discardRoom(code, state, etag)) throw new RoomError('Room expired.', 404);
      continue;
    }
    await overlayPresence(state);
    const result = await mutate(state, now);
    if (result.unchanged) return result.value;
    if (state.phase === 'closed') {
      if (await discardRoom(code, state, etag)) return result.value;
      continue;
    }
    state.revision++;
    state.updatedAt = now;
    if (await store.put(code, state, etag)) {
      await setSnapshot(code, state);
      return typeof result.value === 'function' ? result.value(state) : result.value;
    }
    await new Promise(resolve=>setTimeout(resolve,Math.min(250, 20 * (attempt + 1)) + Math.floor(Math.random() * 60)));
  }
  console.warn('[Cut & Out] Conditional room transaction exhausted retries.');
  throw new RoomError('The room changed. Please try again.', 409);
}
