import { CONFIG } from './config.js';
import { choose, random } from './random.js';
import { uncut } from './board.js';
import { activePlayers, eligible, findPlayer, connected } from './players.js';
import { cut, pick } from './actions.js';
import { notify } from './turn.js';
import { leave } from './leave.js';

export function handleHost(state, now) {
  const host = findPlayer(state, state.hostId);
  if (host && connected(host, now, CONFIG.disconnectMs)) {
    if (state.pause) {
      if (state.deadline) state.deadline = now + state.pause.remaining;
      state.pause = null;
      notify(state, 'Host reconnected. Game resumed.');
      return true;
    }
    return false;
  }
  const next = eligible(state).filter(p => p.id !== state.hostId && connected(p, now, CONFIG.disconnectMs))
    .sort((a,b) => Number(b.status === 'active') - Number(a.status === 'active') || a.joinedAt - b.joinedAt)[0];
  if (!next) return false;
  if (!state.pause && host?.status !== 'left' && ['turn', 'picking', 'repicking'].includes(state.phase)) {
    state.pause = { until: now + CONFIG.hostGraceMs, remaining: Math.max(0, state.deadline - now) };
    notify(state, 'Host disconnected. Waiting briefly.');
    return true;
  }
  if (state.pause && now < state.pause.until) return false;
  state.hostId = next.id;
  if (state.pause) {
    state.deadline = now + state.pause.remaining;
    state.pause = null;
  }
  notify(state, `${next.name} is now the host.`);
  return true;
}

export function tick(state, now, rng = random) {
  let changed = handleHost(state, now);
  if (!state.pause && ['turn','picking','repicking'].includes(state.phase)) {
    const living = activePlayers(state);
    if (living.some(p=>connected(p,now,CONFIG.disconnectMs))) {
      const gone = living.filter(p=>now-p.lastSeen>CONFIG.disconnectMs+CONFIG.hostGraceMs);
      for (const p of gone) { leave(state,p.id,now); changed=true; }
    }
  }
  if (state.pause || state.deadline == null || now < state.deadline) return changed;
  if (['picking', 'repicking'].includes(state.phase)) {
    const ids = [...state.pending];
    for (const id of ids) {
      pick(state, id, choose(uncut(state), rng).value, now);
    }
    return true;
  }
  if (state.phase === 'turn' && activePlayers(state).length > 1) {
    cut(state, state.turnId, choose(uncut(state), rng).value, now, rng, true);
    return true;
  }
  return changed;
}
