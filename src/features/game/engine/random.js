// Uniform, cryptographic random integers in both Node.js (20+) and browsers.
export function random(n) {
  if (!Number.isInteger(n) || n < 1 || n > 0x100000000) throw new Error('Invalid random range.');
  const words = new Uint32Array(1);
  const limit = 0x100000000 - (0x100000000 % n);
  do { globalThis.crypto.getRandomValues(words); } while (words[0] >= limit);
  return words[0] % n;
}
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
