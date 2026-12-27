'use client';
import { useState, useEffect } from 'react';
import Card from '../../../shared/components/Card';
import Button from '../../../shared/components/Button';
import Field from '../../../shared/components/Field';
import { connectedRoundPlayers } from '../utils/rematch.js';

export default function RoundSettings({ room, busy, onStart }) {
  const [mode, setMode] = useState(room.settings?.mode ?? 'numbers');
  const [boardOrder, setBoardOrder] = useState(room.settings?.boardOrder ?? 'random');
  const [lives, setLives] = useState(room.settings?.lives ?? 1);
  const [count, setCount] = useState(room.settings?.count ?? 20);
  const [seconds, setSeconds] = useState(room.settings?.seconds ?? 25);
  const [pickSeconds, setPickSeconds] = useState(room.settings?.pickSeconds ?? 25);
  const locked = room.tournament?.rosterLocked;
  const players = connectedRoundPlayers(room);
  const minCount = Math.max(4,players*2);
  useEffect(()=>setCount(c=>Math.max(Number(c),minCount)),[minCount]);
  return <Card><p className="eyebrow">{room.tournament ? `Tournament · Round ${room.round + 1} of ${room.tournament.totalRounds}` : `Round ${room.round + 1}`}</p><h2>{locked ? 'Start the next round' : 'Set up the board'}</h2>
    {!room.self.isHost ? <p>{locked ? 'Waiting for the host to start the next round.' : 'Waiting for the host to choose the next round’s settings.'}</p> :
    <form onSubmit={e => { e.preventDefault(); onStart({ mode, count, seconds, pickSeconds, boardOrder, lives }); }}>
      {locked && <p>Tournament settings are locked: {room.settings.mode} · {room.settings.boardOrder === 'ordered' ? 'Ordered' : 'Random'} · {room.settings.count} symbols · {room.settings.lives ?? 1} life/lives · {room.settings.seconds}s turn timer · {room.settings.pickSeconds}s pick timer.</p>}
      {!locked && <><Field label="Symbol type"><select value={mode} onChange={e=>setMode(e.target.value)}><option value="numbers">Numbers</option><option value="letters">Alphabets</option><option value="mixed">Mixed</option></select></Field>
      <Field label="Board order" hint="Ordered follows the natural symbol sequence; random shuffles the tiles."><select value={boardOrder} onChange={e=>setBoardOrder(e.target.value)}><option value="random">Random</option><option value="ordered">Ordered</option></select></Field>
      <Field label="Lives per player" hint="Everyone starts each round with the same number of lives."><select value={lives} onChange={e=>setLives(Number(e.target.value))}><option value={1}>1 life (classic)</option><option value={2}>2 lives</option></select></Field>
      <div className="field-grid">
        <Field label="Board size" hint={`Minimum ${Math.max(4, players*2)} symbols`}><input type="number" min={Math.max(4, players*2)} max={100} value={count} onChange={e=>setCount(e.target.value)} required/></Field>
        <Field label="Turn timer (seconds)"><input type="number" min={10} max={200} value={seconds} onChange={e=>setSeconds(e.target.value)} required/></Field>
        <Field label="Secret pick timer (seconds)"><input type="number" min={10} max={90} value={pickSeconds} onChange={e=>setPickSeconds(e.target.value)} required/></Field>
      </div></>}
      <Button disabled={busy||players<2} className="full">{players<2?(locked?'Waiting for at least two tournament players':'Invite at least one friend'):`Start round ${room.round+1} →`}</Button>
    </form>}
  </Card>;
}
