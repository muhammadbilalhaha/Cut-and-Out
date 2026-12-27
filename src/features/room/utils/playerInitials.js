// First and last word distinguish players who share the first name.
const first = word => Array.from(word ?? '')[0] ?? '';
export function playerInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/u).filter(Boolean);
  return (first(words[0]) + (words.length > 1 ? first(words.at(-1)) : '')).toUpperCase() || '?';
}
