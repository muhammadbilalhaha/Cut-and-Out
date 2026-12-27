import { lifeState } from '../utils/lifeFeedback.js';

export default function LifeIndicator({ player, settings }) {
  const { remaining, max } = lifeState(player, settings);
  return <span className={`life-indicator${remaining === 0 ? ' life-indicator--empty' : ''}`} role="img" aria-label={`${remaining} of ${max} lives remaining`}>
    <span className="life-hearts" aria-hidden="true">{Array.from({ length:max }, (_, i) => <span key={i} className={i < remaining ? 'life-heart' : 'life-heart life-heart--empty'}>{i < remaining ? '♥' : '♡'}</span>)}</span>
    <span className="life-count" aria-hidden="true">{remaining}/{max}</span>
  </span>;
}
