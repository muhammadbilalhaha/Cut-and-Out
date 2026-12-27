'use client';
import { useEffect, useRef } from 'react';
import { gameSound } from './events.js';
import { playEffect, unlockSound } from './audio.js';

export default function useGameSound(room) {
  const previous = useRef(null);
  useEffect(()=>{
    // The browser requires a user gesture before playing sound.
    // Keep this event listener mounted because mobile tabs may suspend audio.
    const unlock = () => unlockSound();
    window.addEventListener('pointerdown', unlock, { capture:true, passive:true });
    window.addEventListener('keydown', unlock, { capture:true });
    return ()=>{
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  },[]);
  useEffect(()=>{
    const effect = gameSound(previous.current,room);
    previous.current=room;
    if(effect) playEffect(effect);
  },[room]);
}
