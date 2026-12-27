import { getStore, hosted } from '../storage/store.js';
import { readSnapshot, setSnapshot } from '../storage/cache.js';
import { expired } from './model.js';
import { discardRoom } from './transaction.js';
import { RoomError } from './errors.js';

// Concurrent polls for the same room share a single read on a warm worker.
// Each caller receives a private clone so presence and auth never leak across
// requests. Separate workers still consult the shared cache/authoritative store.
const pending = new Map();
export async function readRoom(code) {
  let load = pending.get(code);
  if (!load) {
    load = (async () => {
      const snapshot = hosted ? await readSnapshot(code) : null;
      if (snapshot && !expired(snapshot, Date.now())) {
        return { state: snapshot, record: null };
      }
      const record = await getStore().get(code);
      if (!record) throw new RoomError('Room not found or expired.', 404);
      if (expired(record.state, Date.now())) {
        await discardRoom(code, record.state, record.etag);
        throw new RoomError('Room expired.', 404);
      }
      await setSnapshot(code, record.state);
      return { state: record.state, record };
    })();
    pending.set(code, load);
    const clear = () => { if (pending.get(code) === load) pending.delete(code); };
    load.then(clear, clear);
  }
  return structuredClone(await load);
}
