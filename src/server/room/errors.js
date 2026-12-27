export class RoomError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function ensure(value, message, status = 400) {
  if (!value) throw new RoomError(message, status);
  return value;
}
