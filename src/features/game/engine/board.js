import { CONFIG } from './config.js';
import { shuffle, random } from './random.js';
import { recordStory } from './story.js';

export function letter(index) {
  let n = index + 1, result = '';
  while (n > 0) {
    n--;
    result = String.fromCharCode(65 + n % 26) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

function token(mode, index) {
  if (mode === 'numbers') return String(index + 1);
  if (mode === 'letters') return letter(index);
  return index % 2 === 0 ? String(index / 2 + 1) : letter((index - 1) / 2);
}

export const uncut = state => state.board.filter(symbol => !symbol.cut);
export function addSymbols(state, amount, rng = random) {
  if (state.board.length + amount > CONFIG.maxBoardCount)
    throw new Error('Board limit reached.');
  const extras = Array.from({ length: amount }, (_, i) => ({
    value: token(state.settings.mode, state.nextSymbol + i), cut: false,
  }));
  state.nextSymbol += amount;
  // Append new unique symbols without moving existing tiles or changing secret mapping.
  // Missing boardOrder on old snapshots deliberately uses the original random behavior.
  state.board.push(...(state.settings.boardOrder === 'ordered' ? extras : shuffle(extras, rng)));
}

export function refillFor(state, affectedCount, rng = random) {
  const needed = Math.max(2, affectedCount * 2);
  const shortfall = needed - uncut(state).length;
  if (shortfall > 0) {
    addSymbols(state, shortfall, rng);
    recordStory(state, 'refill', `Board refill: ${shortfall} fresh symbols added.`);
  }
}
