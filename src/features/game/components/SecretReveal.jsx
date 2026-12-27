import Card from '../../../shared/components/Card';
export default function SecretReveal({ reveal }) {
  if (!reveal?.length) return null;
  return <Card className="reveal-card">
    <p className="eyebrow">The secrets are out</p>
    <h2>Round reveal</h2>
    <p className="reveal-note">Each player’s last held secret. These were hidden until the round ended.</p>
    <div className="reveal-grid">{reveal.map(player => <div key={player.id} className={`reveal-row ${player.winner?'reveal-winner':''}`}>
      <span className="reveal-symbol">{player.symbol ?? '—'}</span>
      <div><strong>{player.name}</strong>{player.winner && <small>Winner</small>}{player.symbol===null&&<small>No pick</small>}</div>
    </div>)}</div>
  </Card>;
}
