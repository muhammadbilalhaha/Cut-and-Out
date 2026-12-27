import { randomUUID } from 'node:crypto';
import { CONFIG } from '../../features/game/engine/config.js';

const key = code => `cut-out:v2:room:${code}`;
const expiry = state => Math.max(1, Math.ceil(Math.min(
  CONFIG.idleRoomMs, state.createdAt + CONFIG.maxRoomMs - Date.now()
) / 1000));
const encode = state => JSON.stringify({ state, etag: randomUUID() });

const CAS = `
local old = redis.call('GET', KEYS[1])
if not old or cjson.decode(old).etag ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
return 1`;
const DELETE = `
local old = redis.call('GET', KEYS[1])
if not old or cjson.decode(old).etag ~= ARGV[1] then return 0 end
return redis.call('DEL', KEYS[1])`;

export class RedisStorageError extends Error {
  constructor(message) { super(message); this.name = 'RedisStorageError'; }
}
export function createRedisStore({ url, token, fetcher } = {}) {
  async function command(parts) {
    const endpoint = url ?? process.env.UPSTASH_REDIS_REST_URL;
    const secret = token ?? process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!endpoint || !secret) throw new RedisStorageError('Missing Redis credentials.');
    let parsed;
    try { parsed = new URL(endpoint); } catch { throw new RedisStorageError('Invalid Redis URL.'); }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash)
      throw new RedisStorageError('Invalid Redis URL.');
    let response;
    try {
      response = await (fetcher ?? fetch)(parsed.toString(), {
        method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(parts), cache: 'no-store', signal: AbortSignal.timeout(10000)
      });
    } catch { throw new RedisStorageError('Redis network request failed.'); }
    if (!response.ok) throw new RedisStorageError(`Redis HTTP ${response.status}`);
    let payload;
    try { payload = await response.json(); } catch { throw new RedisStorageError('Invalid Redis response.'); }
    if (payload.error || !Object.hasOwn(payload, 'result')) throw new RedisStorageError('Redis command rejected.');
    return payload.result;
  }
  return {
    async get(code) {
      const result = await command(['GET', key(code)]);
      if (result === null) return null;
      let record;
      try { record = JSON.parse(result); } catch { throw new RedisStorageError('Invalid room record.'); }
      if (!record?.state || typeof record.etag !== 'string' || record.state.code !== code)
        throw new RedisStorageError('Invalid room record.');
      return record;
    },
    async create(code, state) {
      return await command(['SET', key(code), encode(state), 'NX', 'EX', expiry(state)]) === 'OK';
    },
    async put(code, state, etag) {
      if (!etag) throw new RedisStorageError('Missing room revision.');
      return await command(['EVAL', CAS, 1, key(code), etag, encode(state), expiry(state)]) === 1;
    },
    async delete(code, etag) {
      if (!etag) throw new RedisStorageError('Missing room revision.');
      return await command(['EVAL', DELETE, 1, key(code), etag]) === 1;
    },
  };
}

export const redisStore = createRedisStore();
