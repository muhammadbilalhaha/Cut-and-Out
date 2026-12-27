'use client';
import { useEffect, useState } from 'react';
import { createHitCueDeduper, hitEventKey, hitMessage } from '../utils/lifeFeedback.js';

const newCue = createHitCueDeduper();

export default function HitFeedback({ room }) {
  const key = hitEventKey(room);
  const event = hitMessage(room);
  const selfOut = room?.self?.status === 'out';
  const final = room?.phase === 'result';
  const [cueKey, setCueKey] = useState(null);
  useEffect(() => {
    if (!newCue(key)) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    setCueKey(key);
    // Some devices decline vibration, e.g. before a user gesture. Keep this
    // enhancement optional and never prevent a game update when unsupported.
    try { navigator.vibrate?.(65); } catch {}
  }, [key]);

  if (!event && !selfOut) return null;
  const cue = key && key === cueKey ? ' hit-feedback--cue' : '';
  const selfHitOut = event?.own && event.eliminated;

  return <>
    {(selfOut || selfHitOut) && <div className={`hit-feedback hit-feedback--self-out${selfHitOut ? cue : ''}`} role="alert" data-hit-out="true">
      <span className="hit-symbol" aria-hidden="true">×</span>
      <div className="hit-copy"><strong>YOU ARE OUT</strong><span>{selfHitOut ? 'You lost your last life. ' : ''}{final ? 'The round has ended.' : 'Watch the rest of this round.'}</span></div>
      <span className="hit-badge">OUT</span>
    </div>}
    {event && !selfHitOut && <div key={key} className={`hit-feedback${event.eliminated ? ' hit-feedback--elimination' : ''}${cue}`} role="status">
      <span className="hit-symbol" aria-hidden="true">{event.eliminated ? '×' : '♥'}</span>
      <div className="hit-copy"><strong>{event.title}</strong><span>{event.detail}</span></div>
      <span className="hit-badge">{event.eliminated ? 'OUT' : '−1 LIFE'}</span>
    </div>}
  </>;
}
