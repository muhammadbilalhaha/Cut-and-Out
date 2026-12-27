'use client';
import { useEffect, useState } from 'react';
import { soundEnabled, setSoundEnabled, unlockSound, SOUND_EVENT } from './audio.js';
import './sound.css';

export default function SoundToggle() {
  const [enabled,setEnabled]=useState(true);
  useEffect(()=>{
    setEnabled(soundEnabled());
    const sync=e=>setEnabled(typeof e.detail==='boolean'?e.detail:soundEnabled());
    const storage=()=>setEnabled(soundEnabled());
    window.addEventListener(SOUND_EVENT,sync);
    window.addEventListener('storage',storage);
    return()=>{window.removeEventListener(SOUND_EVENT,sync);window.removeEventListener('storage',storage);};
  },[]);
  const label=enabled?'Mute game sound':'Unmute game sound';
  function toggle(){
    const next=!enabled;
    setEnabled(next);setSoundEnabled(next);
    if(next)unlockSound();
  }
  return <button className="sound-toggle" type="button" aria-label={label} aria-pressed={!enabled} title={label} onClick={toggle}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9v6h4l5 4V5L7 9H3Z"/>{enabled?<><path d="M15 9a4 4 0 0 1 0 6"/><path d="M18 6a8 8 0 0 1 0 12"/></>:<path d="m16 9 5 6m0-6-5 6"/>}
    </svg>
  </button>;
}
