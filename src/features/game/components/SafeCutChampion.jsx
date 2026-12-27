export default function SafeCutChampion({ story, reveal }) {
  const counts = new Map();
  for (const event of story ?? []) {
    if (event.kind === 'safe' && event.playerId) counts.set(event.playerId, (counts.get(event.playerId) ?? 0) + 1);
  }
  if (!counts.size) return null;
  const max = Math.max(...counts.values());
  const names = (reveal ?? []).filter(p => counts.get(p.id) === max).map(p=>p.name);
  return names.length ? <div className="safe-champion"><span>☆</span><div><strong>Safe Cut Champion{names.length>1?'s':''}</strong><p>{names.join(' & ')} · {max} safe cut{max===1?'':'s'}</p></div></div> : null;
}
