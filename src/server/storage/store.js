import { createHash } from 'node:crypto';
import { memoryStore } from './memory-store.js';
import { redisStore } from './redis-store.js';
import { blobStore } from './blob-store.js';

export function resolveProvider(env = process.env) {
  const provider = (env.ROOM_STORAGE_PROVIDER || (env.VERCEL || env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN ? 'redis' : 'memory')).trim().toLowerCase();
  if (!['redis','blob','memory'].includes(provider)) throw new Error('Choose a valid room storage provider: redis or blob.');
  if (provider === 'memory' && env.VERCEL) throw new Error('Connect a private room storage provider before playing online.');
  return provider;
}

const provider = resolveProvider();
export const hosted = provider !== 'memory';
const identity = provider === 'redis' ? process.env.UPSTASH_REDIS_REST_URL :
  provider === 'blob' ? (process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN) : 'local';
export const storageNamespace = `${provider}:${createHash('sha256').update(identity || 'unset').digest('hex').slice(0,16)}`;

export function getStore() {
  if (provider === 'redis' && (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN))
    throw new Error('Connect a private Upstash Redis database before playing online.');
  if (provider === 'blob' && !process.env.BLOB_READ_WRITE_TOKEN && !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN))
    throw new Error('Connect a private Vercel Blob store before playing online.');
  return {redis: redisStore, blob: blobStore, memory: memoryStore}[provider];
}
