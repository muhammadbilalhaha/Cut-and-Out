import Card from '../../../shared/components/Card';
import Link from 'next/link';
import styles from '../styles/tournament.module.css';

export default function TournamentStatus({ room, compact = false }) {
  const series = room.tournament;
  if (!series) return null;
  const { completedRounds, totalRounds, scores, championIds, complete, endedEarly, rosterLocked, currentRound } = series;
  if (compact) return <div className={styles.progress} aria-label="Tournament progress"><strong>Tournament · Round {currentRound} of {totalRounds}</strong><span>{completedRounds} completed</span></div>;
  const champions = scores.filter(player => championIds.includes(player.id));
  const ownRoster = scores.some(player => player.id === room.self.id);
  return <Card className={styles.card}>
    <p className="eyebrow">Tournament · {completedRounds} of {totalRounds} rounds complete</p>
    <h2>{complete || endedEarly ? 'Final leaderboard' : 'Tournament leaderboard'}</h2>
    <progress className={styles.bar} max={totalRounds} value={completedRounds} aria-label="Completed tournament rounds" />
    {!rosterLocked && <p className={styles.hint}>Invite your players. The roster and board settings lock when the first round starts.</p>}
    {complete && <div className={styles.champion} role="status"><strong>{champions.length === 0 ? 'No tournament champion' : champions.length === 1 ? 'Tournament champion' : 'Joint tournament champions'}</strong><p>{champions.length ? champions.map(player => player.name).join(' · ') : 'No player won a round.'}</p></div>}
    {scores.length > 0 && <ol className={styles.ranks} aria-label="Tournament standings">
      {scores.map(p => {
        const rank = scores.findIndex(player => player.wins === p.wins) + 1;
        return <li key={p.id} className={championIds.includes(p.id) ? styles.winner : ''}>
          <span className={styles.rank}>{rank}</span><span className={styles.name}>{p.name}{p.id === room.self.id ? ' (you)' : ''}{p.withdrawn && <small>Left room</small>}</span><strong>{p.wins} {p.wins === 1 ? 'win' : 'wins'}</strong>
        </li>;
      })}
    </ol>}
    {rosterLocked && !ownRoster && !complete && <p className={styles.hint}>The roster is locked. You are watching this tournament as a spectator.</p>}
    {complete && <p className={styles.hint}>All scheduled rounds are finished. Ties share the championship.</p>}
    {endedEarly && <p className={styles.hint}>Tournament ended early: fewer than two roster players remain. No champion is declared, and earned wins remain visible.</p>}
    {(complete || endedEarly) && <Link className="button button--primary full" href="/">Back to home</Link>}
  </Card>;
}
