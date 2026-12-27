import SafeCutChampion from './SafeCutChampion';
import Card from '../../../shared/components/Card';
const labels = {safe:'✓',hit:'×',refill:'+',leave:'↗'};
function StoryEntry({ event }) {
  return <li className="story-entry"><span className={`story-icon story-${event.kind}`}>{labels[event.kind] ?? '·'}</span><span>{event.text}</span></li>;
}
export default function RoundStory({ story, reveal }) {
  if (!story?.length) return null;
  const latest = story.slice(-6);
  const earlier = story.slice(0, -6);
  return <Card className="story-card">
    <p className="eyebrow">The round in review</p><h2>Round Story</h2>
    <SafeCutChampion story={story} reveal={reveal}/>
    <ul>{latest.map(e=><StoryEntry key={e.id} event={e}/>)}</ul>
    {earlier.length>0 && <details><summary>Show {earlier.length} earlier moments</summary><ul>{earlier.map(e=><StoryEntry key={e.id} event={e}/>)}</ul></details>}
  </Card>;
}
