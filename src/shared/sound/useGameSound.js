'use client';
import { useEffect, useRef } from 'react';
import { gameSound, isOlderGameView } from './events.js';
import { playEffect, recoverSound, unlockSound } from './audio.js';

export default function useGameSound(room) {
  const previous = useRef(null);
  useEffect(() => {
    // Audio contexts may require a gesture again after a lock or tab suspension.
    // Keep the listeners mounted; click/touchend also cover older mobile Safari.
    const unlock = () => unlockSound();
    const recover = () => { if (!document.hidden) recoverSound(); };
    const options = {capture: true, passive: true};
    window.addEventListener('pointerdown', unlock, options);
    window.addEventListener('touchend', unlock, options);
    window.addEventListener('click', unlock, options);
    window.addEventListener('keydown', unlock, {capture: true});
    document.addEventListener('visibilitychange', recover);
    window.addEventListener('pageshow', recover);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('touchend', unlock, true);
      window.removeEventListener('click', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      document.removeEventListener('visibilitychange', recover);
      window.removeEventListener('pageshow', recover);
    };
  }, []);
  useEffect(() => {
    if (isOlderGameView(previous.current, room)) return;
    const effect = gameSound(previous.current, room);
    previous.current = room;
    if (effect) playEffect(effect);
  }, [room]);
}
