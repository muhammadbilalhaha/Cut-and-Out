import { CONFIG } from '../../features/game/engine/config.js';
import { startRound } from '../../features/game/engine/round.js';
import { cut, pick } from '../../features/game/engine/actions.js';
import { leave } from '../../features/game/engine/leave.js';
import { tick, handleHost } from '../../features/game/engine/timers.js';
import { assertHost, findPlayer, eligible, activePlayers, connected } from '../../features/game/engine/players.js';
import { getStore } from '../storage/store.js';
import { isClosed, markSeen, overlayPresence, setSnapshot } from '../storage/cache.js';
import { createIdentity, roomCode, authenticate } from './identity.js';
import { newRoom, join, expired } from './model.js';
import { roomView } from './view.js';
import { transact } from './transaction.js';
import { readRoom } from './read.js';
import { ensure, RoomError } from './errors.js';

export async function createRoom(name, playerLimit, tournamentRounds) {
  const now = Date.now(), { player, token } = createIdentity(name, now);
  for (let i = 0; i < 8; i++) {
    const code = roomCode();
    if (await isClosed(code)) continue;
    const state = newRoom(code, player, now, playerLimit, tournamentRounds);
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

// Avoid authoritative Redis reads when the presence snapshot proves that the
// timer engine cannot make a change (notably during the host grace pause).
export function mustTick(state, now) {
  const host = findPlayer(state, state.hostId);
  const hostConnected = host && connected(host, now, CONFIG.disconnectMs);
  const successor = () => eligible(state).some(p => p.id !== state.hostId && connected(p, now, CONFIG.disconnectMs));
  if (state.pause) return Boolean(hostConnected || (now >= state.pause.until && successor()));
  if (!hostConnected && successor()) return true;
  if (state.deadline != null && state.deadline <= now) return true;
  if (!['turn','picking','repicking'].includes(state.phase)) return false;
  const living = activePlayers(state);
  return living.some(p => connected(p, now, CONFIG.disconnectMs)) &&
    living.some(p => now - p.lastSeen > CONFIG.disconnectMs + CONFIG.hostGraceMs);
}

export async function getRoom(code, token) {
  if (await isClosed(code)) throw new RoomError('Room closed.', 404);
  let { state, record } = await readRoom(code);
  let self = authenticate(state, token);
  if (!self) {
    record = await getStore().get(code);
    state = record?.state;
    self = state && authenticate(state, token);
    ensure(self && !expired(state, Date.now()), 'Invalid room session.', 401);
    await setSnapshot(code, state);
  }
  const now = Date.now();
  self.lastSeen = now; // this authenticated request itself proves presence
  await markSeen(code, self.id, now);
  await overlayPresence(state);
  if (!mustTick(state, now)) return roomView(state, self, now);
  return transact(code, (live, time) => {
    const member = ensure(authenticate(live, token), 'Invalid room session.', 401);
    member.lastSeen = time;
    const changed = tick(live, time);
    return changed ? { value: updated => roomView(updated, member, time) } :
      { unchanged: true, value: roomView(live, member, time) };
  }, { initialRecord: record });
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
    } else if (kind === 'start' || kind === 'rematch') {
      ensure(action.round === state.round, 'That round already started.', 409);
      if (kind === 'rematch') {
        assertHost(state, self.id);
        ensure(state.phase === 'result' && state.settings && action.phaseId === state.phaseId, 'You can rematch only after the last round ends.', 409);
        startRound(state, self.id, state.settings, now);
      } else startRound(state, self.id, action.settings, now);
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
