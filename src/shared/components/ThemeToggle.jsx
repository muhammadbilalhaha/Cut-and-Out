'use client';
import { useEffect, useState } from 'react';

export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('cutout-theme');
    const selected = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDark(selected);
    document.documentElement.dataset.theme = selected ? 'dark' : 'light';
    const sync = () => setDark(document.documentElement.dataset.theme==='dark');
    window.addEventListener('cutout-theme-change',sync);
    return ()=>window.removeEventListener('cutout-theme-change',sync);
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    const theme = next ? 'dark' : 'light';
    localStorage.setItem('cutout-theme', theme);
    document.documentElement.dataset.theme = theme;
    window.dispatchEvent(new Event('cutout-theme-change'));
  }
  return <button className="theme-toggle" onClick={toggle} aria-label={dark?'Switch to light mode':'Switch to dark mode'} title={dark?'Light mode':'Dark mode'}><span aria-hidden="true">{dark?'☀':'☾'}</span><span className="theme-label">{dark?'Light':'Dark'}</span></button>;
}
