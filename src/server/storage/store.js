import { memoryStore } from './memory-store.js';
import { blobStore } from './blob-store.js';

export const hosted = Boolean(process.env.VERCEL || process.env.BLOB_READ_WRITE_TOKEN);
export function getStore() {
  if (hosted && !process.env.BLOB_READ_WRITE_TOKEN &&
    !(process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)) {
    throw new Error('Connect a private Vercel Blob store before playing online.');
  }
  return hosted ? blobStore : memoryStore;
}
