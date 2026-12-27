import { CONFIG } from '../../features/game/engine/config.js';
import { startRound } from '../../features/game/engine/round.js';
import { cut, pick } from '../../features/game/engine/actions.js';
import { leave } from '../../features/game/engine/leave.js';
import { tick, handleHost } from '../../features/game/engine/timers.js';
import { assertHost, findPlayer, eligible } from '../../features/game/engine/players.js';
import { getStore, hosted } from '../storage/store.js';
import { isClosed, markSeen, overlayPresence, readSnapshot, setSnapshot } from '../storage/cache.js';
import { createIdentity, roomCode, authenticate } from './identity.js';
import { newRoom, join, expired } from './model.js';
import { roomView } from './view.js';
import { transact, discardRoom } from './transaction.js';
import { ensure, RoomError } from './errors.js';

export async function createRoom(name, playerLimit) {
  const now = Date.now(), { player, token } = createIdentity(name, now);
  for (let i = 0; i < 8; i++) {
    const code = roomCode();
    if (await isClosed(code)) continue;
    const state = newRoom(code, player, now, playerLimit);
    if (await getStore().create(code, state)) {
      await Promise.all([markSeen(code, player.id, now), setSnapshot(code, state)]);
      return { token, room: roomView(state, player, now) };
    }
  }
  throw new RoomError('Could not create room. Please try again.', 503);
}

export async function joinRoom(code, name) {
  const { player, token } = createIdentity(name, Date.now());
  return transact(code, (state, now) => {
    join(state, player);
    return { value: async updated => {
      await markSeen(code, player.id, now);
      return { token, room: roomView(updated, player, now) };
    } };
  });
}

function mustTick(state, now) {
  const host = findPlayer(state, state.hostId);
  return Boolean(state.pause || (state.deadline != null && state.deadline <= now) ||
    !host || host.status === 'left' || now - host.lastSeen > CONFIG.disconnectMs ||
    (['turn','picking','repicking'].includes(state.phase) && state.players.some(p=>p.status==='active' && now-p.lastSeen>CONFIG.disconnectMs+CONFIG.hostGraceMs)));
}

export async function getRoom(code, token) {
  if (await isClosed(code)) throw new RoomError('Room closed.', 404);
  let state = hosted ? await readSnapshot(code) : null;
  if (!state || expired(state, Date.now())) {
    const record = await getStore().get(code);
    if (!record) throw new RoomError('Room not found or expired.', 404);
    if (expired(record.state, Date.now())) {
      await discardRoom(code, record.state, record.etag);
      throw new RoomError('Room expired.', 404);
    }
    state = record.state;
    await setSnapshot(code, state);
  }
  let self = authenticate(state, token);
  if (!self) {
    const latest = await getStore().get(code);
    state = latest?.state;
    self = state && authenticate(state, token);
    ensure(self && !expired(state, Date.now()), 'Invalid room session.', 401);
  }
  const now = Date.now();
  await markSeen(code, self.id, now);
  await overlayPresence(state);
  if (!mustTick(state, now)) return roomView(state, self, now);
  return transact(code, (live, time) => {
    const member = ensure(authenticate(live, token), 'Invalid room session.', 401);
    const changed = tick(live, time);
    return changed ? { value: updated => roomView(updated, member, time) } :
      { unchanged: true, value: roomView(live, member, time) };
  });
}

export async function roomAction(code, token, action) {
  return transact(code, async (state, now) => {
    const self = ensure(authenticate(state, token), 'Invalid room session.', 401);
    self.lastSeen = now;
    await markSeen(code, self.id, now);
    const changed = tick(state, now);
    const kind = action.kind;
    if (state.pause && !['leave', 'close'].includes(kind)) {
      return changed ? { value: r => roomView(r, self, now) } :
        { unchanged: true, value: roomView(state, self, now) };
    }
    if (kind === 'pick' || kind === 'cut') {
      if (action.phaseId !== state.phaseId || action.round !== state.round || changed) {
        return changed ? { value: r => roomView(r, self, now) } :
          { unchanged: true, value: roomView(state, self, now) };
      }
      if (kind === 'pick') pick(state, self.id, String(action.value), now);
      else cut(state, self.id, String(action.value), now);
    } else if (kind === 'start') {
      ensure(action.round === state.round, 'That round already started.', 409);
      startRound(state, self.id, action.settings, now);
    } else if (kind === 'leave') {
      leave(state, self.id, now);
      if (eligible(state).length) handleHost(state, now);
      return { value: { left: true } };
    } else if (kind === 'close') {
      assertHost(state, self.id);
      state.phase = 'closed';
      return { value: { closed: true } };
    } else throw new RoomError('Unknown action.');
    return { value: updated => roomView(updated, self, now) };
  });
}
