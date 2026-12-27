'use client';
import { useEffect, useState } from 'react';

export default function Timer({ deadline, serverNow, pauseUntil }) {
  const [remaining, setRemaining] = useState(null);
  useEffect(() => {
    const offset = serverNow - Date.now();
    const end = pauseUntil ?? deadline;
    if (!end) { setRemaining(null); return; }
    const update = () => setRemaining(Math.max(0, Math.ceil((end - Date.now() - offset) / 1000)));
    update(); const timer = setInterval(update, 250); return () => clearInterval(timer);
  }, [deadline, serverNow, pauseUntil]);
  if (remaining === null) return null;
  return <div className={`timer ${remaining<=5?'timer-urgent':''}`} aria-label={`${remaining} seconds remaining`}>
    <span>{pauseUntil?'Paused':'Time left'}</span><strong>{remaining}s</strong></div>;
}
