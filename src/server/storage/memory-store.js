const rooms = globalThis.__cutoutRooms ??= new Map();

export const memoryStore = {
  async get(code) {
    const value = rooms.get(code);
    return value ? structuredClone(value) : null;
  },
  async create(code, state) {
    if (rooms.has(code)) return false;
    rooms.set(code, { state: structuredClone(state), etag: '1' });
    return true;
  },
  async put(code, state, etag) {
    if (rooms.get(code)?.etag !== etag) return false;
    rooms.set(code, { state: structuredClone(state), etag: String(Number(etag) + 1) });
    return true;
  },
  async delete(code, etag) {
    if (rooms.get(code)?.etag !== etag) return false;
    rooms.delete(code);
    return true;
  },
};
