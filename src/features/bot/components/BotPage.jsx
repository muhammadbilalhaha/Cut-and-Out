'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Card from '../../../shared/components/Card';
import Field from '../../../shared/components/Field';
import Button from '../../../shared/components/Button';
import Alert from '../../../shared/components/Alert';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import ThemeToggle from '../../../shared/components/ThemeToggle';
import GameBoard from '../../game/components/GameBoard';
import TurnOrder from '../../game/components/TurnOrder';
import RoundStory from '../../game/components/RoundStory';
import SecretReveal from '../../game/components/SecretReveal';
import { createBotMatch, startBotRound, playHuman, nextBotEvent, runBotEvent, botView, HUMAN_ID } from '../engine/match.js';

export default function BotPage() {
  const [name, setName] = useState('');
  const [settings, setSettings] = useState({ mode:'numbers', count:20, seconds:25, pickSeconds:25 });
  const [match, setMatch] = useState(null);
  const matchRef = useRef(null);
  function commit(next) { matchRef.current = next; setMatch(next); }
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const active = match && match.phase !== 'result';

  useEffect(() => {
    if (!active) return;
    const event = nextBotEvent(match);
    if (!event) return;
    // Absolute deadlines preserve timer behavior after sleep or a background tab.
    function run() {
      // Ignore callbacks from a previous state or abandoned match.
      if (matchRef.current !== match) return;
      commit(runBotEvent(match, event, Date.now()));
    }
    const timeout = setTimeout(run, Math.max(0, event.at - Date.now()) + 10);
    const visible = () => { if (!document.hidden && Date.now() >= event.at) run(); };
    const focus = () => { if (Date.now() >= event.at) run(); };
    document.addEventListener('visibilitychange',visible);
    window.addEventListener('focus',focus);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange',visible);
      window.removeEventListener('focus',focus);
    };
  }, [match, active]);

  function start(e) {
    e.preventDefault();
    setError('');
    try {
      const now = Date.now();
      const current = matchRef.current ?? createBotMatch(name, now);
      if (current.phase !== 'lobby' && current.phase !== 'result') return;
      commit(startBotRound(current, settings, now));
      window.scrollTo({ top:0, behavior:'instant' });
    } catch (err) { setError(err.message); }
  }
  function action(kind, { value }) {
    const expected = { round:match.round, phaseId:match.phaseId };
    // The board only offers legal actions; phase guard rejects double clicks.
    if (matchRef.current === match) commit(playHuman(match, kind, value, expected, Date.now()));
  }
  function abandon() {
    setConfirm(false); commit(null); setError('');
  }
  const field = (key, value) => setSettings(s => ({...s, [key]:value}));
  const room = match ? botView(match, Date.now()) : null;
  return <section className={active ? 'bot-mode game-stage' : 'bot-mode bot-setup'}>
    {active ? <>
      <header className="game-topbar bot-topbar"><div className="game-brand">Cut <span>&amp;</span> Out <small>BOT MODE</small></div><div className="bot-actions"><ThemeToggle/><Button type="button" variant="secondary" onClick={()=>setConfirm(true)}>End match</Button></div></header>
      <div className="game-stage-inner"><p className="bot-local-status">Playing locally · No online room or server storage.</p>
        <TurnOrder room={room}/><GameBoard room={room} busy={false} onAction={action}/>
      </div>
    </> : <>
      <Link className="bot-back" href="/">← Back to online play</Link>
      <div className="bot-heading"><p className="eyebrow">Single player · Local play</p><h1>Bot Mode</h1><p>Play the original Cut &amp; Out rules against a fair computer opponent. No friend, account or cloud storage required.</p></div>
      {room?.phase === 'result' && <Card className="victory">
        <div className="trophy" aria-hidden="true">★</div><p className="eyebrow">Round {room.round} finished</p>
        <h2>{room.winnerId === HUMAN_ID ? 'You win!' : room.players.find(p => p.id === room.winnerId)?.name + ' wins!'}</h2>
        <p>{room.winnerId === HUMAN_ID ? 'You survived every cut.' : 'Try a new strategy in the next round.'}</p>
        <div className="bot-score" aria-label="Match score">{room.players.map(p=><div key={p.id}><strong>{p.wins}</strong><span>{p.name}</span></div>)}</div>
        <a className="button button--primary" href="#bot-round-settings">Play again →</a>
      </Card>}
      <Card className="bot-settings" id="bot-round-settings">
        <p className="eyebrow">{match ? `Round ${match.round + 1}` : 'Start your match'}</p><h2>Set up the board</h2>
        <form onSubmit={start}>
          {!match && <Field label="Your display name"><input autoComplete="nickname" maxLength={24} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Bilal" required/></Field>}
          <Field label="Symbol type"><select value={settings.mode} onChange={e=>field('mode',e.target.value)}><option value="numbers">Numbers</option><option value="letters">Alphabets</option><option value="mixed">Mixed</option></select></Field>
          <div className="field-grid">
            <Field label="Board size" hint="Minimum 4 symbols"><input type="number" min={4} max={100} value={settings.count} onChange={e=>field('count',e.target.value)} required/></Field>
            <Field label="Turn timer (seconds)"><input type="number" min={10} max={200} value={settings.seconds} onChange={e=>field('seconds',e.target.value)} required/></Field>
            <Field label="Secret pick timer (seconds)"><input type="number" min={10} max={90} value={settings.pickSeconds} onChange={e=>field('pickSeconds',e.target.value)} required/></Field>
          </div>
          <Alert>{error}</Alert><Button className="full">Start round {(match?.round ?? 0)+1} →</Button>
          <p className="form-note">The bot picks independently and cannot use your secret for its decisions.</p>
        </form>
      </Card>
      {room?.phase === 'result' && <><SecretReveal reveal={room.reveal}/><RoundStory story={room.story} reveal={room.reveal}/><Button type="button" variant="secondary" onClick={abandon}>New match / reset score</Button></>}
    </>}
    {confirm && <ConfirmModal title="End this match?" message="The current round and match score will be lost." confirmLabel="End match" onCancel={()=>setConfirm(false)} onConfirm={abandon}/>}
  </section>;
}
