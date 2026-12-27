'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, rememberSession, savedName } from '../hooks/api';
import Card from '../../../shared/components/Card';
import Button from '../../../shared/components/Button';
import Field from '../../../shared/components/Field';
import Alert from '../../../shared/components/Alert';

export default function RoomForm({ initialCode = '', onJoined }) {
  const [mode, setMode] = useState(initialCode ? 'join' : 'create');
  const [name, setName] = useState('');
  const [playerLimit, setPlayerLimit] = useState(8);
  const [format, setFormat] = useState('regular');
  const [tournamentRounds, setTournamentRounds] = useState(5);
  const [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  useEffect(() => setName(savedName()), []);
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setError(''); setBusy(true);
    try {
      const result = await api('/api/room', { body: { kind: mode, name, code, playerLimit, ...(mode === 'create' && format === 'tournament' ? { tournamentRounds } : {}) } });
      rememberSession(result, name);
      if (onJoined) onJoined(result.token, result.room);
      else router.push(`/room/${result.room.code}`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <Card className="room-form">
    {!initialCode && <div className="tabs" role="group" aria-label="Room action">
      <button type="button" className={mode === 'create' ? 'selected' : ''} onClick={() => { setMode('create'); setError(''); }}>Create room</button>
      <button type="button" className={mode === 'join' ? 'selected' : ''} onClick={() => { setMode('join'); setError(''); }}>Join room</button>
    </div>}
    {initialCode && <><p className="eyebrow">You have an invite</p><h2>Room {initialCode}</h2></>}
    <form onSubmit={submit}>
      <Field label="Your display name"><input maxLength={24} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Bilal" required autoComplete="nickname"/></Field>
      {mode === 'create' && <Field label="Game format"><select value={format} onChange={e=>setFormat(e.target.value)}><option value="regular">Regular room</option><option value="tournament">Tournament</option></select></Field>}
      {mode === 'create' && format === 'tournament' && <Field label="Tournament rounds" hint="Each round win earns one point. Highest score wins the tournament."><input type="number" min={2} max={20} value={tournamentRounds} onChange={e=>setTournamentRounds(e.target.value)} required/></Field>}
      {mode === 'create' && <Field label="Player limit" hint="Choose 2–20 active players"><input type="number" min={2} max={20} value={playerLimit} onChange={e=>setPlayerLimit(e.target.value)} required/></Field>}
      {mode === 'join' && <Field label="Room code"><input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} minLength={6} required autoCapitalize="characters" spellCheck="false"/></Field>}
      <Alert>{error}</Alert>
      <Button className="full" disabled={busy || !name.trim() || (mode === 'join' && code.trim().length !== 6)}>{busy ? 'Connecting…' : mode === 'create' ? (format === 'tournament' ? 'Create tournament →' : 'Create room →') : 'Join room →'}</Button>
      <p className="form-note">No account. No permanent game history.</p>
    </form>
  </Card>;
}
