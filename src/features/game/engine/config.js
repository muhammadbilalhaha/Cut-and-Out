export const CONFIG = Object.freeze({
  minPlayers: 2,
  maxPlayers: 20,
  defaultPlayerLimit: 8,
  maxSpectators: 8,
  initialCount: 20,
  maxInitialCount: 100,
  minTimer: 10,
  maxPickTimer: 90,
  maxTurnTimer: 200,
  defaultTimer: 25,
  disconnectMs: 35_000,
  hostGraceMs: 25_000,
  idleRoomMs: 30 * 60_000,
  maxRoomMs: 6 * 60 * 60_000,
  maxBoardCount: 750,
});

export const MODES = Object.freeze(['numbers', 'letters', 'mixed']);
export const BOARD_ORDERS = Object.freeze(['random', 'ordered']);
export function validateSettings(settings, playerCount) {
  const mode = settings?.mode;
  const boardOrder = settings?.boardOrder ?? 'random';
  const lives = Number(settings?.lives ?? 1);
  if (!Number.isInteger(lives) || lives < 1 || lives > 2) throw new Error('Choose 1 or 2 lives.');
  const count = Number(settings?.count);
  const seconds = Number(settings?.seconds);
  const pickSeconds = Number(settings?.pickSeconds ?? seconds);
  if (!MODES.includes(mode)) throw new Error('Choose numbers, letters or mixed.');
  if (!BOARD_ORDERS.includes(boardOrder)) throw new Error('Choose random or ordered board symbols.');
  if (!Number.isInteger(count) || count < playerCount * 2 || count > CONFIG.maxInitialCount)
    throw new Error(`Choose between ${playerCount * 2} and ${CONFIG.maxInitialCount} symbols.`);
  if (!Number.isInteger(seconds) || seconds < CONFIG.minTimer || seconds > CONFIG.maxTurnTimer)
    throw new Error('Set the turn timer between 10 and 200 seconds.');
  if (!Number.isInteger(pickSeconds) || pickSeconds < CONFIG.minTimer || pickSeconds > CONFIG.maxPickTimer)
    throw new Error('Set the secret pick timer between 10 and 90 seconds.');
  return { mode, count, seconds, pickSeconds, boardOrder, lives };
}
