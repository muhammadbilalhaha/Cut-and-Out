// Derive brief effects from observable game state, never from secret symbols.
export function gameSound(previous, next) {
  if (!previous || !next || previous.round !== next.round ||
    (previous.code && next.code && previous.code !== next.code) ||
    (previous.matchId && next.matchId && previous.matchId !== next.matchId)) return null;
  if (next.phase === 'result' && previous.phase !== 'result') {
    return next.winnerId === next.self?.id ? 'victory' : 'elimination';
  }
  const oldOut = new Set((previous.players ?? []).filter(p => ['out','left'].includes(p.status)).map(p => p.id));
  if ((next.players ?? []).some(p => ['out','left'].includes(p.status) && !oldOut.has(p.id))) return 'elimination';
  if (next.lastCut && (!previous.lastCut || next.lastCut.value !== previous.lastCut.value ||
    next.lastCut.playerId !== previous.lastCut.playerId)) return 'cut';
  return null;
}
