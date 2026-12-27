import { CONFIG } from '../../features/game/engine/config.js';
import { canStart, eligible } from '../../features/game/engine/players.js';
import { newTournament } from '../../features/tournament/engine/tournament.js';

export function newRoom(code, player, now, playerLimit = CONFIG.defaultPlayerLimit, tournamentRounds) {
  playerLimit = Number(playerLimit);
  if (!Number.isInteger(playerLimit) || playerLimit < 2 || playerLimit > CONFIG.maxPlayers)
    throw new Error("Choose a player limit between 2 and 20.");
  player.colorSlot = 0;
  return {
    code, revision: 1, createdAt: now, updatedAt: now, hostId: player.id,
    players: [player], playerLimit, tournament: newTournament(tournamentRounds), lastCut: null, phase: 'lobby', phaseId: 0, round: 0, board: [],
    nextSymbol: 0, settings: null, order: [], turnId: null, deadline: null,
    pending: [], pause: null, resumeAfterId: null, winnerId: null,
    story: [], notice: { id: 1, text: 'Room created. Invite your friends!' },
  };
}
export function expired(state, now) {
  return state.phase === 'closed' || now - state.updatedAt > CONFIG.idleRoomMs || now - state.createdAt > CONFIG.maxRoomMs;
}
export function join(state, player) {
  const limit = state.playerLimit ?? CONFIG.defaultPlayerLimit;
  if (eligible(state).length >= limit + CONFIG.maxSpectators)
    throw new Error('This room is full.');
  if (eligible(state).some(p => p.name.toLocaleLowerCase() === player.name.toLocaleLowerCase()))
    throw new Error('That display name is already taken in this room.');
  const used = new Set(eligible(state).map(p => p.colorSlot));
  player.colorSlot = Array.from({length:CONFIG.maxPlayers+CONFIG.maxSpectators},(_,i)=>i).find(i=>!used.has(i));
  if (canStart(state) && !state.tournament?.roster && eligible(state).length < limit) player.status = 'lobby';
  else player.status = 'spectator';
  state.players.push(player);
}
