import { CONFIG } from '../../features/game/engine/config.js';
import { hosted } from '../storage/store.js';
import { connected, eligible } from '../../features/game/engine/players.js';
import { tournamentView } from '../../features/tournament/engine/tournament.js';

export function roomView(state, self, now) {
  const players = eligible(state).map(p => ({
    id: p.id, name: p.name, status: p.status, wins: p.wins, lives: p.lives ?? (p.status === 'active' ? state.settings?.lives ?? 1 : 0),
    connected: connected(p, now, CONFIG.disconnectMs), colorSlot: p.colorSlot ?? state.players.indexOf(p),
  }));
  // Reveal the round participants' final held symbols only after the round is over.
  const reveal = state.phase === 'result'
    ? state.order.map(id => {
        const p = state.players.find(player => player.id === id);
        return p ? { id:p.id, name:p.name, symbol:p.lastSecret ?? null, winner:id===state.winnerId } : null;
      }).filter(Boolean)
    : null;
  return {
    code: state.code, revision: state.revision, phase: state.phase, phaseId: state.phaseId,
    syncIntervalMs: hosted ? 2800 : 450,
    playerLimit: state.playerLimit ?? CONFIG.defaultPlayerLimit, lastCut: state.lastCut ?? null, lastHit: state.lastHit ?? null,
    round: state.round, hostId: state.hostId, players, board: state.board,
    settings: state.settings, tournament: tournamentView(state), order: state.order, turnId: state.turnId,
    deadline: state.pause ? null : state.deadline,
    pauseUntil: state.pause?.until ?? null, pendingCount: state.pending.length,
    winnerId: state.winnerId, reveal, story: state.phase === 'result' ? (state.story ?? []) : null, notice: state.notice, serverNow: now,
    self: { id: self.id, name: self.name, status: self.status, lives: self.lives ?? (self.status === 'active' ? state.settings?.lives ?? 1 : 0), secret: self.status === 'active' ? self.secret : null,
      needsPick: state.pending.includes(self.id), isHost: self.id === state.hostId },
  };
}
