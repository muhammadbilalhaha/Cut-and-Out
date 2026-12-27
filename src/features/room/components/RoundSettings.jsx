'use client';
import { useState, useEffect } from 'react';
import Card from '../../../shared/components/Card';
import Button from '../../../shared/components/Button';
import Field from '../../../shared/components/Field';

export default function RoundSettings({ room, busy, onStart }) {
  const [mode, setMode] = useState(room.settings?.mode ?? 'numbers');
  const [count, setCount] = useState(room.settings?.count ?? 20);
  const [seconds, setSeconds] = useState(room.settings?.seconds ?? 25);
  const [pickSeconds, setPickSeconds] = useState(room.settings?.pickSeconds ?? 25);
  const locked = room.tournament?.rosterLocked;
  const roster = new Set(room.tournament?.scores.map(p => p.id) ?? []);
  const players = Math.min(room.playerLimit, room.players.filter(p => p.connected && (!locked || roster.has(p.id))).length);
  const minCount = Math.max(4,players*2);
  useEffect(()=>setCount(c=>Math.max(Number(c),minCount)),[minCount]);
  return <Card><p className="eyebrow">{room.tournament ? `Tournament · Round ${room.round + 1} of ${room.tournament.totalRounds}` : `Round ${room.round + 1}`}</p><h2>{locked ? 'Start the next round' : 'Set up the board'}</h2>
    {!room.self.isHost ? <p>{locked ? 'Waiting for the host to start the next round.' : 'Waiting for the host to choose the next round’s settings.'}</p> :
    <form onSubmit={e => { e.preventDefault(); onStart({ mode, count, seconds, pickSeconds }); }}>
      {locked && <p>Tournament settings are locked: {room.settings.mode} · {room.settings.count} symbols · {room.settings.seconds}s turn timer · {room.settings.pickSeconds}s pick timer.</p>}
      {!locked && <><Field label="Symbol type"><select value={mode} onChange={e=>setMode(e.target.value)}><option value="numbers">Numbers</option><option value="letters">Alphabets</option><option value="mixed">Mixed</option></select></Field>
      <div className="field-grid">
        <Field label="Board size" hint={`Minimum ${Math.max(4, players*2)} symbols`}><input type="number" min={Math.max(4, players*2)} max={100} value={count} onChange={e=>setCount(e.target.value)} required/></Field>
        <Field label="Turn timer (seconds)"><input type="number" min={10} max={200} value={seconds} onChange={e=>setSeconds(e.target.value)} required/></Field>
        <Field label="Secret pick timer (seconds)"><input type="number" min={10} max={90} value={pickSeconds} onChange={e=>setPickSeconds(e.target.value)} required/></Field>
      </div></>}
      <Button disabled={busy||players<2} className="full">{players<2?(locked?'Waiting for at least two tournament players':'Invite at least one friend'):`Start round ${room.round+1} →`}</Button>
    </form>}
  </Card>;
}
