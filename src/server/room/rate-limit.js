import { createHash } from 'node:crypto';
import { readRateBucket, setRateBucket } from '../storage/cache.js';
import { RoomError } from './errors.js';

// Best-effort, short-lived throttling. No stored raw IP or tracking history.
export async function limitRoomEntry(request) {
  if (!process.env.VERCEL) return;
  const ip = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-forwarded-for');
  if (!ip) return;
  const bucket = Math.floor(Date.now() / 60_000);
  const key = createHash('sha256').update(`cutout:${bucket}:${ip.split(',')[0].trim()}`).digest('hex');
  const count = Number(await readRateBucket(key) || 0);
  if (count >= 40) throw new RoomError('Too many room attempts. Wait a minute and try again.', 429);
  await setRateBucket(key, count + 1);
}
