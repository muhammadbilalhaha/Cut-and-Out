import { getCache } from '@vercel/functions';
import { hosted, storageNamespace } from './store.js';

const local = globalThis.__cutoutTemporary ??= new Map();
const key = (code, suffix) => `co:v3:${storageNamespace}:${code}:${suffix}`;
async function read(k) {
  if (!hosted || !process.env.VERCEL) {
    const item = local.get(k);
    if (!item || Date.now() >= item.expires) return null;
    return structuredClone(item.value);
  }
  try { return await getCache().get(k); } catch { return null; }
}
async function write(k, value, ttl) {
  if (!hosted || !process.env.VERCEL) {
    local.set(k, { value: structuredClone(value), expires: Date.now() + ttl * 1000 });
    return;
  }
  try { await getCache().set(k, value, { ttl }); } catch { /* cache is an optimization */ }
}
async function drop(k) {
  if (!hosted || !process.env.VERCEL) { local.delete(k); return; }
  try { await getCache().delete(k); } catch { /* short TTL still expires */ }
}
export const readSnapshot = code => read(key(code, 'snapshot'));
export const setSnapshot = (code, state) => write(key(code, 'snapshot'), state, 4);
export const dropSnapshot = code => drop(key(code, 'snapshot'));
export const markClosed = code => write(key(code, 'closed'), true, 60);
export const isClosed = code => read(key(code, 'closed'));
export const markSeen = (code, id, now) => write(key(code, `presence:${id}`), now, 90);
export async function overlayPresence(state) {
  await Promise.all(state.players.map(async p => {
    const seen = await read(key(state.code, `presence:${p.id}`));
    if (typeof seen === 'number') p.lastSeen = Math.max(p.lastSeen, seen);
  }));
}
export async function clearPresence(state) {
  await Promise.all(state.players.map(p => drop(key(state.code, `presence:${p.id}`))));
}

export const readRateBucket = keyHash => read('co:v3:rate:' + storageNamespace + ':' + keyHash);
export const setRateBucket = (keyHash, count) => write('co:v3:rate:' + storageNamespace + ':' + keyHash, count, 70);
