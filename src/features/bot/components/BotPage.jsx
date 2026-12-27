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
import HitFeedback from '../../game/components/HitFeedback';
import TurnOrder from '../../game/components/TurnOrder';
import RoundStory from '../../game/components/RoundStory';
import SecretReveal from '../../game/components/SecretReveal';
import SoundToggle from '../../../shared/sound/SoundToggle';
import useGameSound from '../../../shared/sound/useGameSound';
import useMatchHistory from '../../history/hooks/useMatchHistory';
import { createBotMatch, startBotRound, resetBotRound, playHuman, nextBotEvent, runBotEvent, botView, HUMAN_ID } from '../engine/match.js';
import { survivalLevel, readSurvivalBest, saveSurvivalBest, MAX_BOTS } from '../engine/survival.js';

const DEFAULT_SETTINGS = { mode:'numbers', boardOrder:'random', count:20, seconds:25, pickSeconds:25, lives:1 };

function Scores({ room }) {
  const sorted = [...room.players].sort((a,b)=>b.wins-a.wins);
  if (sorted.length===2) return <div className="bot-score" aria-label="Match score">{sorted.map(p=><div key={p.id}><strong>{p.wins}</strong><span>{p.name}</span></div>)}</div>;
  return <details className="bot-leaderboard"><summary>Match scoreboard · {sorted.length} players</summary>
    <ol>{sorted.map(p=><li key={p.id}><span>{p.name}{p.id===HUMAN_ID?' (you)':''}</span><strong>{p.wins} win{p.wins===1?'':'s'}</strong></li>)}</ol></details>;
}
function Best({ streak, best, level }) {
  return <div className="bot-progress" aria-label="Survival progress">
    <span>Level <strong>{level}</strong></span><span>Streak <strong>{streak}</strong></span><span>Best <strong>{best}</strong></span>
  </div>;
}

export default function BotPage() {
  const [name, setName] = useState('');
  const [playMode, setPlayMode] = useState('classic');
  const [botCount, setBotCount] = useState(1);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [match, setMatch] = useState(null);
  const [best, setBest] = useState(0);
  const matchRef = useRef(null);
  function commit(next) { matchRef.current = next; setMatch(next); }
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const active = match && match.phase !== 'result';
  const survival = match ? Boolean(match.survival) : playMode === 'survival';
  const room = match ? botView(match, Date.now()) : null;
  useGameSound(room);
  useMatchHistory(room,{ mode:survival?'survival':'bot', matchId:match?.matchId, level:match?.survival?.level });

  useEffect(() => {
    try { setBest(readSurvivalBest(window.localStorage)); } catch {}
    if (new URLSearchParams(window.location.search).get('mode')==='survival') setPlayMode('survival');
  }, []);
  useEffect(() => {
    if (match?.phase !== 'result' || !match.survival) return;
    // Store only a number, never a match's private symbols or board.
    const streak = match.survival.streak;
    try {
      const saved=saveSurvivalBest(window.localStorage,streak);
      setBest(current=>Math.max(current,saved));
    } catch { setBest(current=>Math.max(current,streak)); }
  }, [match]);

  useEffect(() => {
    if (!active) return;
    const event = nextBotEvent(match);
    if (!event) return;
    // Absolute deadlines preserve timer behavior after sleep or a background tab.
    let timeout;
    function run() {
      if (matchRef.current !== match) return;
      const now=Date.now();
      if (now<event.at) {
        clearTimeout(timeout);
        timeout=setTimeout(run,event.at-now+10);
        return;
      }
      commit(runBotEvent(match,event,now));
    }
    timeout=setTimeout(run,Math.max(0,event.at-Date.now())+10);
    const visible = () => { if (!document.hidden && Date.now()>=event.at) run(); };
    const focus = () => { if (Date.now()>=event.at) run(); };
    document.addEventListener('visibilitychange',visible);
    window.addEventListener('focus',focus);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange',visible);
      window.removeEventListener('focus',focus);
    };
  }, [match, active]);

  function start(e, quick=false) {
    e?.preventDefault();
    setError('');
    try {
      const now=Date.now();
      const current=matchRef.current ?? createBotMatch(name,now,{ mode:playMode,botCount });
      if (current.phase!=='lobby'&&current.phase!=='result') return;
      const selected=quick && current.settings ? current.settings : settings;
      const next=startBotRound(current,selected,now);
      setSettings(s=>({...s,...next.settings}));
      commit(next);
      window.scrollTo({top:0,behavior:'instant'});
    } catch(err) { setError(err.message); }
  }
  function restartSurvival() {
    if (matchRef.current!==match || match.phase!=='result') return;
    try {
      const now=Date.now(), fresh=createBotMatch(match.players.find(p=>p.id===HUMAN_ID).name,now,{ mode:'survival' });
      commit(startBotRound(fresh,match.settings,now));
      window.scrollTo({top:0,behavior:'instant'});
    } catch(err) { setError(err.message); }
  }
  function action(kind,{value}) {
    const expected={matchId:match.matchId,round:match.round,phaseId:match.phaseId};
    if (matchRef.current===match) commit(playHuman(match,kind,value,expected,Date.now()));
  }
  function abandon() {
    setConfirm(null); commit(null); setError('');
  }
  function reset() {
    setConfirm(null);
    const current=matchRef.current;
    if (!current || current.phase==='result' || current.survival) return;
    try {
      commit(resetBotRound(current,Date.now()));
      window.scrollTo({top:0,behavior:'instant'});
    } catch(err) { setError(err.message); }
  }
  const field=(key,value)=>setSettings(s=>({...s,[key]:value}));
  const chooseBots=value=>{
    const count=Number(value);
    setBotCount(count);
    setSettings(s=>({...s,count:Math.max(Number(s.count)||0,(count+1)*2)}));
  };
  const result=room?.phase==='result';
  const humanWon=room?.winnerId===HUMAN_ID;
  const actualBots=(match?.playerLimit??botCount+1)-1;
  const nextLevel=survival ? survivalLevel((match?.survival?.level??1)+(result&&humanWon?1:0),match?.settings??settings) : null;
  const shownBest=Math.max(best,match?.survival?.streak??0);

  return <section className={active?'bot-mode game-stage':'bot-mode bot-setup'}>
    {active ? <>
      <header className="game-topbar bot-topbar"><div className="game-brand">Cut <span>&amp;</span> Out <small>{survival?'SURVIVAL':'BOT MODE'}</small></div>
        <div className="bot-actions"><SoundToggle/><ThemeToggle/><Button type="button" variant="secondary" onClick={()=>setConfirm('end')}>End match</Button></div></header>
      <div className="game-stage-inner"><div className="bot-local-row"><p className="bot-local-status" role="status">{room.botThinking ?? `Local play · ${actualBots} bot${actualBots===1?'':'s'}`}</p>
        {!survival && <Button type="button" variant="ghost" onClick={()=>setConfirm('reset')}>Reset round</Button>}</div>
        {survival&&<Best level={match.survival.level} streak={match.survival.streak} best={shownBest}/>}
        <TurnOrder room={room}/><GameBoard room={room} busy={false} onAction={action}/>
      </div>
    </> : <>
      <Link className="bot-back" href="/">← Back to online play</Link>
      <div className="bot-heading"><p className="eyebrow">Single player · Local play</p><h1>{survival?'Survival Mode':'Bot Mode'}</h1>
        <p>{survival?'Win each level to continue. More bots and shorter timers make each level progressively harder.':'Play the original Cut & Out rules against fair computer opponents. No friend, account or cloud storage required.'}</p></div>
      {result && (room.lastHit || room.self.status==='out') && <div className="result-hit-feedback"><HitFeedback room={room}/></div>}
      {result && <Card className="victory">
        <div className="trophy" aria-hidden="true">★</div><p className="eyebrow">{survival?`Level ${match.survival.level} finished`:`Round ${room.round} finished`}</p>
        <h2>{survival?(humanWon?'Level cleared!':'Survival run ended'):(humanWon?'You win!':room.players.find(p=>p.id===room.winnerId)?.name+' wins!')}</h2>
        <p>{survival?(humanWon?`Next: ${nextLevel.botCount} bot${nextLevel.botCount===1?'':'s'}, ${nextLevel.settings.seconds}s turns.`:`You cleared ${match.survival.streak} level${match.survival.streak===1?'':'s'}.`):humanWon?'You survived every cut.':'Try a new strategy in the next round.'}</p>
        {survival?<Best level={match.survival.level} streak={match.survival.streak} best={shownBest}/>:<Scores room={room}/>}
        <Button type="button" onClick={survival&&!humanWon?restartSurvival:e=>start(e,true)}>
          {survival?(humanWon?`Next level ${match.survival.level+1} →`:'Start new survival run →'):'Quick rematch →'}
        </Button>
        <Alert>{error}</Alert>
      </Card>}
      {!match && <Card className="bot-settings">
        <div className="tabs bot-tabs" role="group" aria-label="Solo game mode">
          <button type="button" className={!survival?'selected':''} aria-pressed={!survival} onClick={()=>{setPlayMode('classic');setError('');}}>Bot Match</button>
          <button type="button" className={survival?'selected':''} aria-pressed={survival} onClick={()=>{setPlayMode('survival');setError('');}}>Survival</button>
        </div>
        {survival&&<Best level={1} streak={0} best={best}/>}
        <p className="eyebrow">Start your match</p><h2>Set up the board</h2>
        <form onSubmit={start}>
          <Field label="Your display name"><input autoComplete="nickname" maxLength={24} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Bilal" required/></Field>
          {!survival&&<Field label="Number of bots" hint="1–19 opponents (20 players maximum including you)"><select value={botCount} onChange={e=>chooseBots(e.target.value)}>
            {Array.from({length:MAX_BOTS},(_,i)=><option key={i+1} value={i+1}>{i+1} bot{i===0?'':'s'}</option>)}
          </select></Field>}
          <SettingsFields settings={settings} field={field} minCount={(actualBots+1)*2} survival={survival}/>
          {survival&&<p className="form-note bot-survival-note">Level 1: 1 bot, 20 symbols, 25-second timers. Every win increases the challenge; maximum 19 bots and minimum 10-second timers. Best streak is saved on this browser.</p>}
          <Alert>{error}</Alert><Button className="full">{survival?'Start survival →':'Start round 1 →'}</Button>
          <p className="form-note">Bots pick independently and cannot use your secret for decisions.</p>
        </form>
      </Card>}
      {result&&!survival&&<Card className="bot-settings" id="bot-round-settings">
        <p className="eyebrow">Round {match.round+1} · {actualBots} bot{actualBots===1?'':'s'}</p><h2>Change round settings</h2>
        <form onSubmit={start}>
          <SettingsFields settings={settings} field={field} minCount={(actualBots+1)*2} survival={false}/>
          <Alert>{error}</Alert><Button className="full">Start round {match.round+1} →</Button>
        </form>
      </Card>}
      {result&&<><SecretReveal reveal={room.reveal}/><RoundStory story={room.story} reveal={room.reveal}/><Button type="button" variant="secondary" onClick={abandon}>New match / reset score</Button></>}
    </>}
    {confirm&&<ConfirmModal title={confirm==='reset'?'Reset this round?':'End this match?'}
      message={confirm==='reset'?'The current round will restart with fresh secrets and the same settings. Previous scores remain.':survival?'This ends your survival run. Your best streak remains saved.':'The current round and match score will be lost.'}
      confirmLabel={confirm==='reset'?'Reset round':'End match'} onCancel={()=>setConfirm(null)} onConfirm={confirm==='reset'?reset:abandon}/>}
  </section>;
}

function SettingsFields({settings,field,minCount,survival}) {
  return <>
    <div className="field-grid">
      <Field label="Symbol type"><select value={settings.mode} onChange={e=>field('mode',e.target.value)}><option value="numbers">Numbers</option><option value="letters">Alphabets</option><option value="mixed">Mixed</option></select></Field>
      <Field label="Board order"><select value={settings.boardOrder} onChange={e=>field('boardOrder',e.target.value)}><option value="random">Random</option><option value="ordered">Ordered</option></select></Field>
      <Field label="Lives per player" hint="You and every bot have equal lives."><select value={settings.lives ?? 1} onChange={e=>field('lives',Number(e.target.value))}><option value={1}>1 life (classic)</option><option value={2}>2 lives</option></select></Field>
      {!survival&&<>
        <Field label="Board size" hint={`Minimum ${minCount} symbols`}><input type="number" min={minCount} max={100} value={settings.count} onChange={e=>field('count',e.target.value)} required/></Field>
        <Field label="Turn timer (seconds)"><input type="number" min={10} max={200} value={settings.seconds} onChange={e=>field('seconds',e.target.value)} required/></Field>
        <Field label="Secret pick timer (seconds)"><input type="number" min={10} max={90} value={settings.pickSeconds} onChange={e=>field('pickSeconds',e.target.value)} required/></Field>
      </>}
    </div>
  </>;
}
