import Card from '../../../shared/components/Card';
const confetti = Array.from({length: 14}, (_, i)=>i);
export default function Victory({ room }) {
  const winner = room.players.find(p=>p.id===room.winnerId);
  if (!winner) return <Card><h2>Round ended</h2><p>{(room.tournament?.complete || room.tournament?.endedEarly) ? 'No winner in this round. See the final leaderboard.' : 'No winner. Set up the next round.'}</p></Card>;
  return <Card className="victory">
    <div className="confetti" aria-hidden="true">{confetti.map(i=><i key={i} style={{'--i':i}}/>)}</div>
    <div className="trophy" aria-hidden="true"><svg viewBox="0 0 40 40" width="38" height="38"><path d="M20 3.5 25 14.5 37 16 28.2 24.4 30.8 36 20 30 9.2 36 11.8 24.4 3 16 15 14.5Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round"/></svg></div><p className="eyebrow">Round {room.round} winner</p>
    <h1>{winner.name} wins!</h1><p>{room.self.id===winner.id?'You survived every cut!':'The last survivor takes the victory.'}</p>
    <p className="victory-room">Room {room.code} · {(room.tournament?.complete || room.tournament?.endedEarly) ? "Tournament finished." : "Stay together for the next round."}</p>
    {!room.tournament?.complete && !room.tournament?.endedEarly && (room.self.isHost ? <a className="button button--primary" href="#next-round">Play again →</a> : <small>Waiting for the host to start the next round.</small>)}
  </Card>;
}
