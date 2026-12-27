// A streak is a sequence of completed winning levels. No hidden information is
// stored, and abandoning or losing a level never increments the streak.
export const SURVIVAL_BEST_KEY = 'cutout.bot.survival.best.v1';
export const MAX_BOTS = 19;

export function survivalLevel(level, { mode = 'numbers', boardOrder = 'random', lives = 1 } = {}) {
  if (!Number.isSafeInteger(level) || level < 1) throw new Error('Invalid survival level.');
  const botCount = Math.min(MAX_BOTS, level);
  return {
    botCount,
    settings: {
      mode, boardOrder, lives, count: Math.max(20, (botCount + 1) * 3),
      seconds: Math.max(10, 25 - (level - 1) * 2),
      pickSeconds: Math.max(10, 25 - (level - 1) * 2),
    },
  };
}

export function readSurvivalBest(storage) {
  try {
    const parsed = Number(storage.getItem(SURVIVAL_BEST_KEY));
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
  } catch { return 0; }
}
export function saveSurvivalBest(storage, streak) {
  const best = Math.max(readSurvivalBest(storage), streak);
  try { storage.setItem(SURVIVAL_BEST_KEY, String(best)); } catch {}
  return best;
}
