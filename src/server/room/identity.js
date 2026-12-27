import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normalizeCode = input => String(input ?? '').trim().toUpperCase();
export function validCode(code) { return /^[A-HJ-NP-Z2-9]{6}$/.test(code); }
export const hash = value => createHash('sha256').update(value).digest('hex');
export function createIdentity(name, now) {
  const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 24 || /[\x00-\x1f\x7f]/.test(clean))
    throw new Error('Enter a display name of 1–24 characters.');
  const token = randomBytes(32).toString('base64url');
  const player = {
    id: randomUUID(), tokenHash: hash(token), name: clean, status: 'lobby',
    secret: null, lastSecret: null, wins: 0, joinedAt: now, lastSeen: now,
  };
  return { player, token };
}
export function authenticate(state, token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const digest = hash(token);
  return state.players.find(p => p.tokenHash === digest && p.status !== 'left') ?? null;
}
