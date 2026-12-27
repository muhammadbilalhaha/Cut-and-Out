'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { browserHistoryStorage, clearHistory, HISTORY_CHANGED, HISTORY_KEY, HISTORY_LIMIT, loadHistory, summarizeHistory } from '../engine/history.js';
import Card from '../../../shared/components/Card';
import Button from '../../../shared/components/Button';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import styles from '../styles/history.module.css';

const modeLabels = { online: 'Online', tournament: 'Tournament', bot: 'Bot', survival: 'Survival' };
const outcomeLabels = { win: 'Won', loss: 'Lost', draw: 'No winner', spectated: 'Watched' };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function ResultCard({ entry }) {
  const detail = entry.mode === 'survival' && entry.level ? `Level ${entry.level}` :
    entry.mode === 'tournament' && entry.totalRounds ? `Round ${entry.round} of ${entry.totalRounds}` : `Round ${entry.round}`;
  return <li className={styles.result}>
    <div className={styles.resultHead}>
      <div><span className={styles.mode}>{modeLabels[entry.mode]} · {detail}</span>
        <time dateTime={new Date(entry.date).toISOString()}>{dateFormat.format(new Date(entry.date))}</time></div>
      <strong className={`${styles.outcome} ${styles[entry.outcome]}`}>{outcomeLabels[entry.outcome]}</strong>
    </div>
    <p className={styles.matchup}><strong>{entry.player}</strong>{entry.outcome === 'spectated' ? ' watched ' : ' vs. '}{entry.opponents.length ? entry.opponents.join(', ') : 'other players'}</p>
    <p className={styles.winner}>{entry.winner ? <>Winner: <strong>{entry.winner}</strong></> : 'Round ended without a winner'}{entry.seriesComplete && <> · {entry.champions.length ? <>Champion{entry.champions.length > 1 ? 's' : ''}: <strong>{entry.champions.join(', ')}</strong></> : 'No tournament champion'}</>}</p>
  </li>;
}

export default function HistoryPage() {
  const [entries, setEntries] = useState([]);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState('all');
  const [confirm, setConfirm] = useState(false);
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const refresh = () => {
      const storage = browserHistoryStorage();
      setEntries(loadHistory(storage));
      if (!storage) setWarning('Local storage is unavailable in this browser.');
      setReady(true);
    };
    const storageChanged = event => { if (event.key === HISTORY_KEY || event.key == null) refresh(); };
    refresh();
    window.addEventListener(HISTORY_CHANGED, refresh);
    window.addEventListener('storage', storageChanged);
    return () => {
      window.removeEventListener(HISTORY_CHANGED, refresh);
      window.removeEventListener('storage', storageChanged);
    };
  }, []);
  const summary = summarizeHistory(entries);
  const filtered = filter === 'all' ? entries : entries.filter(entry => entry.mode === filter);
  function handleClear() {
    if (clearHistory(browserHistoryStorage())) {
      setEntries([]); setConfirm(false); setWarning('');
      window.dispatchEvent(new Event(HISTORY_CHANGED));
    } else {
      setConfirm(false); setWarning('Could not clear local history. Try again when browser storage is available.');
    }
  }
  return <section className={styles.page}>
    <Link className={styles.back} href="/">← Back to play</Link>
    <header className={styles.heading}>
      <p className="eyebrow">Your personal scorebook</p>
      <h1>Match History</h1>
      <p>See your latest completed rounds. Saved only in this browser, with no cloud storage.</p>
    </header>
    {warning && <p className="alert" role="status">{warning}</p>}
    <div className={styles.stats} aria-label="Match record">
      {[
        ['Played', summary.played], ['Wins', summary.wins], ['Losses', summary.losses], ['No winner', summary.draws],
      ].map(([label, count]) => <Card key={label} className={styles.stat}><strong>{count}</strong><span>{label}</span></Card>)}
    </div>
    <Card className={styles.resultsCard}>
      <div className={styles.toolbar}>
        <div><h2>Recent rounds</h2><small>{entries.length} saved · {summary.spectated} watched</small></div>
        <label className={styles.filter}><span>Game mode</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All modes</option>{Object.entries(modeLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      {!ready ? <p className={styles.empty}>Loading history…</p> : filtered.length === 0 ? <div className={styles.empty}><strong>{entries.length ? 'No rounds in this mode.' : 'Your scorebook is ready.'}</strong><p>{entries.length ? 'Choose another game mode.' : 'Complete a round and your result will appear here.'}</p>{!entries.length && <Link className="button button--primary" href="/">Play a game →</Link>}</div> :
        <ul className={styles.results}>{filtered.map(entry => <ResultCard key={entry.id} entry={entry}/>)}</ul>}
      <footer className={styles.footer}><small>Latest {HISTORY_LIMIT} rounds on this device. Clearing browser data also removes them.</small><Button variant="secondary" type="button" disabled={!entries.length} onClick={() => setConfirm(true)}>Clear history</Button></footer>
    </Card>
    {confirm && <ConfirmModal title="Clear match history?" message="All saved round results on this browser will be permanently removed. This does not change your active matches, tournament scores or survival best streak." confirmLabel="Clear history" onConfirm={handleClear} onCancel={() => setConfirm(false)}/>}
  </section>;
}
