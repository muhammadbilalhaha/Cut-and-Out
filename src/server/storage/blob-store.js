import { get, put, del, BlobPreconditionFailedError, BlobError } from '@vercel/blob';

const path = code => `cut-out/rooms/${code}.json`;
const options = { access: 'private', addRandomSuffix: false, contentType: 'application/json', ttlDays: 1 };
function conflict(error) {
  return error instanceof BlobPreconditionFailedError || (error instanceof BlobError && /already exists|overwrite/i.test(error.message));
}

export const blobStore = {
  async get(code) {
    const item = await get(path(code), { access: 'private', useCache: false });
    if (!item) return null;
    if (item.statusCode !== 200 || !item.stream) throw new Error('Room storage is unavailable.');
    const state = await new Response(item.stream).json();
    return { state, etag: item.blob.etag };
  },
  async create(code, state) {
    try {
      await put(path(code), JSON.stringify(state), { ...options, allowOverwrite: false });
      return true;
    } catch (error) {
      if (conflict(error)) return false;
      throw error;
    }
  },
  async put(code, state, etag) {
    try {
      await put(path(code), JSON.stringify(state), { ...options, allowOverwrite: true, ifMatch: etag });
      return true;
    } catch (error) {
      if (conflict(error)) return false;
      throw error;
    }
  },
  async delete(code, etag) {
    try {
      await del(path(code), { ifMatch: etag });
      return true;
    } catch (error) {
      if (conflict(error)) return false;
      throw error;
    }
  },
};
