import { createRoom, joinRoom } from '../../../server/room/service.js';
import { handle, bodyFrom, codeFrom } from '../../../server/room/http.js';
import { limitRoomEntry } from '../../../server/room/rate-limit.js';
import { RoomError } from '../../../server/room/errors.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  return handle(async () => {
    await limitRoomEntry(request);
    const body = await bodyFrom(request);
    if (body.kind === 'create') return createRoom(body.name, body.playerLimit, body.tournamentRounds);
    if (body.kind === 'join') return joinRoom(codeFrom(body.code), body.name);
    throw new RoomError('Choose Create Room or Join Room.');
  });
}
