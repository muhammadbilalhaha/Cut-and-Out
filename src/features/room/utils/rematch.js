import { CONFIG, validateSettings } from '../../game/engine/config.js';

export function connectedRoundPlayers(room) {
  const roster = new Set(room.tournament?.scores.map(p => p.id) ?? []);
  return Math.min(room.playerLimit ?? CONFIG.defaultPlayerLimit, room.players.filter(p => p.connected && (!room.tournament?.rosterLocked || roster.has(p.id))).length);
}

export function rematchAvailability(room) {
  if (room.phase !== 'result' || room.tournament?.complete || room.tournament?.endedEarly || !room.settings) return { available:false, reason:null };
  const players = connectedRoundPlayers(room);
  if (players < CONFIG.minPlayers) return { available:false, reason:'Wait for at least two connected players.' };
  try { validateSettings(room.settings, players); }
  catch { return { available:false, reason:'The previous board is too small for the current players. Adjust the round settings.' }; }
  return { available:true, reason:null };
}
