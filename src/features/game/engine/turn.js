import { activePlayers, findPlayer } from './players.js';
import { recordTournamentResult } from '../../tournament/engine/tournament.js';

export function notify(state, text) {
  state.notice = { id: (state.notice?.id ?? 0) + 1, text };
}
export function nextPhase(state, phase, deadline) {
  state.phase = phase;
  state.phaseId++;
  state.deadline = deadline;
}
export function finishIfNeeded(state) {
  const living = activePlayers(state);
  if (living.length > 1) return false;
  const winner = living[0] || null;
  if (state.phase !== 'result') {
    if (winner) winner.wins++;
    recordTournamentResult(state.tournament, state.round, winner?.id);
    state.winnerId = winner?.id ?? null;
    state.turnId = null;
    state.pending = [];
    nextPhase(state, 'result', null);
    notify(state, winner ? `${winner.name} wins!` : 'Round ended without a winner.');
  }
  return true;
}
export function advanceTurn(state, afterId, now) {
  if (finishIfNeeded(state)) return;
  const start = state.order.indexOf(afterId);
  for (let offset = 1; offset <= state.order.length; offset++) {
    const id = state.order[(start + offset) % state.order.length];
    if (findPlayer(state, id)?.status === 'active') {
      state.turnId = id;
      nextPhase(state, 'turn', now + state.settings.seconds * 1000);
      return;
    }
  }
  throw new Error('Turn order has no survivor.');
}
