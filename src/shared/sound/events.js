// Derive effects only from the published game view; never inspect secret symbols.
function sameMatch(previous, next) {
  if (!previous || !next) return false;
  if (previous.code && next.code && previous.code !== next.code) return false;
  if (previous.matchId && next.matchId && previous.matchId !== next.matchId) return false;
  return true;
}

// Poll responses can arrive after a newer action response. Keep the newest
// baseline so the next refresh cannot replay an already processed sound.
export function isOlderGameView(previous, next) {
  if (!sameMatch(previous, next)) return false;
  if (Number.isFinite(previous.round) && Number.isFinite(next.round)) {
    if (next.round < previous.round) return true;
    if (next.round > previous.round) return false;
  }
  const hasRevisions = Number.isFinite(previous.revision) && Number.isFinite(next.revision);
  const before = hasRevisions ? previous.revision : previous.phaseId;
  const after = hasRevisions ? next.revision : next.phaseId;
  return Number.isFinite(before) && Number.isFinite(after) && after < before;
}

export function gameSound(previous, next) {
  if (!sameMatch(previous, next) || previous.round !== next.round ||
    isOlderGameView(previous, next)) return null;

  // An individual player's final win/loss is more meaningful than the cut
  // which concluded the round (or an elimination missed during polling).
  if (next.phase === 'result' && previous.phase !== 'result') {
    return next.winnerId && next.winnerId === next.self?.id ? 'victory' : 'elimination';
  }

  // Keep compatibility with snapshots from older rooms and with disconnect
  // eliminations which have no life-loss event.
  const oldActive = new Set((previous.players ?? []).filter(p => p.status === 'active').map(p => p.id));
  const newOut = (next.players ?? []).some(p =>
    oldActive.has(p.id) && ['out', 'left'].includes(p.status));
  if (newOut) return 'elimination';

  const hit = next.lastHit;
  if (hit?.id != null && hit.id !== previous.lastHit?.id) {
    if (hit.eliminated === true || (hit.eliminated == null && hit.remainingLives === 0)) return 'elimination';
    if (hit.eliminated === false || Number.isFinite(hit.remainingLives)) return 'life-loss';
  }

  if (next.lastCut && (!previous.lastCut || next.lastCut.value !== previous.lastCut.value ||
    next.lastCut.playerId !== previous.lastCut.playerId)) return 'cut';
  return null;
}
