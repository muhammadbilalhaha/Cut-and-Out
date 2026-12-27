import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveProvider } from '../src/server/storage/store.js';
test('production defaults to Redis; explicit Blob remains available without code changes',()=>{
 assert.equal(resolveProvider({VERCEL:'1'}),'redis');
 assert.equal(resolveProvider({VERCEL:'1',ROOM_STORAGE_PROVIDER:'blob'}),'blob');
 assert.equal(resolveProvider({VERCEL:'1',ROOM_STORAGE_PROVIDER:'redis'}),'redis');
 assert.equal(resolveProvider({}),'memory');
 assert.equal(resolveProvider({UPSTASH_REDIS_REST_URL:'https://example.test'}),'redis');
 assert.throws(()=>resolveProvider({VERCEL:'1',ROOM_STORAGE_PROVIDER:'memory'}));
 assert.throws(()=>resolveProvider({ROOM_STORAGE_PROVIDER:'unknown'}));
});
