import { get, head, put, del, BlobPreconditionFailedError, BlobError, BlobNotFoundError } from '@vercel/blob';

const path = code => `cut-out/rooms/${code}.json`;
const options = { access: 'private', addRandomSuffix: false, contentType: 'application/json', ttlDays: 1 };
const readOptions = () => ({
  access: 'private', useCache: false,
  // A fresh signal opts out of Next.js GET request deduplication. Room reads
  // must reflect each successful write, including during the same request.
  abortSignal: new AbortController().signal,
  headers: { 'Cache-Control': 'no-cache', 'Accept-Encoding': 'identity' },
});
const isConflict = error => error instanceof BlobPreconditionFailedError;
const isDuplicate = error => isConflict(error) || (error instanceof BlobError && /already exists|allowOverwrite/i.test(error.message));

export function createBlobStore(sdk = { get, head, put, del }) {
  async function read(code) {
    const item = await sdk.get(path(code), readOptions());
    if (!item) return null;
    if (item.statusCode !== 200 || !item.stream) throw new Error('Room storage is unavailable.');
    const state = await new Response(item.stream).json();
    return { state, etag: item.blob.etag };
  }
  async function metadata(code) {
    try { return await sdk.head(path(code), { abortSignal: new AbortController().signal }); }
    catch (error) { if (error instanceof BlobNotFoundError) return null; throw error; }
  }
  async function verifiedRead(code) {
    // The control-plane HEAD ETag is used for conditional writes. Bracket the
    // uncached body read with metadata reads so it cannot be paired with an
    // ETag from a different concurrent revision.
    for (let attempt = 0; attempt < 4; attempt++) {
      const before = await metadata(code);
      if (!before) return null;
      const record = await read(code);
      if (!record) return null;
      const after = await metadata(code);
      if (!after) return null;
      if (before.etag && before.etag === after.etag) return { state: record.state, etag: after.etag };
    }
    throw new BlobPreconditionFailedError();
  }
  return {
    async get(code, { verifyMetadata = false } = {}) {
      if (verifyMetadata) return verifiedRead(code);
      const record = await read(code);
      if (record && (!record.etag || record.etag.startsWith('W/'))) return verifiedRead(code);
      return record;
    },
    async create(code, state) {
      try {
        await sdk.put(path(code), JSON.stringify(state), { ...options, allowOverwrite: false });
        return true;
      } catch (error) {
        if (isDuplicate(error)) return false;
        throw error;
      }
    },
    async put(code, state, etag) {
      if (!etag) throw new Error('Room storage returned no ETag.');
      try {
        await sdk.put(path(code), JSON.stringify(state), { ...options, allowOverwrite: true, ifMatch: etag });
        return true;
      } catch (error) {
        if (isConflict(error)) return false;
        throw error;
      }
    },
    async delete(code, etag) {
      if (!etag) throw new Error('Room storage returned no ETag.');
      try {
        await sdk.del(path(code), { ifMatch: etag });
        return true;
      } catch (error) {
        if (isConflict(error)) return false;
        throw error;
      }
    },
  };
}
export const blobStore = createBlobStore();
