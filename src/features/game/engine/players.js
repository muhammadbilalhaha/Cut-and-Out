export const activePlayers = state => state.players.filter(p => p.status === 'active');
export const findPlayer = (state, id) => state.players.find(p => p.id === id);
export const eligible = state => state.players.filter(p => p.status !== 'left');
export const canStart = state => ['lobby', 'result'].includes(state.phase);
export const connected = (p, now, disconnectMs) => p.status !== 'left' && now - p.lastSeen <= disconnectMs;

export function assertPlayer(state, id) {
  const player = findPlayer(state, id);
  if (!player || player.status === 'left') throw new Error('You are not in this room.');
  return player;
}
export function assertHost(state, id) {
  if (state.hostId !== id) throw new Error('Only the host can do that.');
}
