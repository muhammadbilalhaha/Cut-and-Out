// Views may come from an older room that predates configurable lives.
export function lifeState(player, settings) {
  const max = Number(settings?.lives) === 2 ? 2 : 1;
  const remaining = player?.status === 'out' || player?.status === 'left' ? 0 :
    Number.isInteger(player?.lives) ? Math.min(max, Math.max(0, player.lives)) : max;
  return { remaining, max };
}

export function hitEventKey(room) {
  const hit = room?.lastHit;
  if (!hit || hit.id == null) return null;
  return JSON.stringify([room.code ?? room.matchId ?? 'local', room.round, hit.id]);
}

export function hitMessage(room) {
  const hit = room?.lastHit;
  if (!hit) return null;
  const own = hit.playerId === room.self?.id;
  const name = hit.playerName ?? room.players?.find(p => p.id === hit.playerId)?.name ?? 'A player';
  const remaining = hit.remainingLives;
  const max = hit.maxLives;
  const eliminated = Boolean(hit.eliminated);
  return {
    own, eliminated,
    title: eliminated ? (own ? 'YOU ARE OUT' : `${name} is OUT`) :
      (own ? 'You lost a life' : `${name} lost a life`),
    detail: eliminated ? (own ? 'You lost your last life.' : 'Lost their last life.') :
      `${remaining} of ${max} lives remaining.`,
  };
}

// Remember a small bounded set of events so an update, or the board being
// replaced by the result screen, will not trigger a second animation/vibration.
export function createHitCueDeduper(limit = 256) {
  const seen = new Set();
  return key => {
    if (!key || seen.has(key)) return false;
    seen.add(key);
    if (seen.size > limit) seen.delete(seen.values().next().value);
    return true;
  };
}
