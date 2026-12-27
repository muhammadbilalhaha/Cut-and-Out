import { randomInt } from 'node:crypto';

export const random = n => randomInt(n);
export function choose(items, rng = random) {
  if (!items.length) throw new Error('No eligible choices remain.');
  return items[rng(items.length)];
}
export function shuffle(items, rng = random) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
