import Card from '../../../shared/components/Card';
import Timer from './Timer';
import PrivateSecret from './PrivateSecret';
import HitFeedback from './HitFeedback';
import LifeIndicator from './LifeIndicator';
import { playerColor } from '../../room/utils/playerColor';

export default function GameBoard({ room, busy, onAction }) {
  const picking = ['picking','repicking'].includes(room.phase);
  const currentId = room.phase==='turn' && !room.pauseUntil ? room.turnId : null;
  const isTurn = currentId===room.self.id;
  const mayAct = !busy && !room.pauseUntil && (picking ? room.self.needsPick : isTurn);
  const current = room.players.find(p => p.id===currentId);
  const message = room.pauseUntil ? 'Waiting for the host to reconnect' :
    picking ? (room.self.needsPick?'Pick your secret symbol':`Waiting for ${room.pendingCount} player(s) to choose`) :
    isTurn ? 'Your turn — make a safe cut' : `${current?.name ?? 'Another player'} is choosing a cut`;
  return <Card className="board-card">
    <div className="board-heading"><div><p className="eyebrow">Round {room.round} • {room.settings?.mode}</p><h2>{message}</h2></div><Timer deadline={room.deadline} serverNow={room.serverNow} pauseUntil={room.pauseUntil}/></div>
    {<p className="turn-now" style={playerColor(current)} role="status"><span className="turn-dot"/>Current turn: <strong>{current?.name ?? (room.pauseUntil?"Paused":"Picking secrets")}</strong><span className="turn-state">{current?(isTurn?"Your turn":"Waiting"):(room.self.needsPick?"Choose":"Wait")}</span></p>}
    <HitFeedback room={room}/>
    <div className="board-private">{room.self.secret!==null && <PrivateSecret key={room.round+":"+room.self.secret} secret={room.self.secret}/>}
      {room.self.status==='spectator' && <div className="spectator-label">{room.tournament?.rosterLocked ? (room.tournament.scores.some(p=>p.id===room.self.id) ? 'Spectating. You can join the next round.' : 'Spectating. This tournament roster is locked.') : 'Spectating. You can join the next round.'}</div>}
      {room.self.status==='active' && <div className="board-life"><span>Your lives</span><LifeIndicator player={room.self} settings={room.settings}/></div>}
    </div>
    <div className="board-grid" role="group" aria-label="Symbol board">
      {room.board.map(tile => <button key={tile.value} type="button" disabled={!mayAct||tile.cut}
        className={`tile ${tile.cut?'cut':''} ${room.lastCut?.value===tile.value?'last-cut':''}`} onClick={()=>onAction(picking?'pick':'cut',{value:tile.value})}
        aria-label={`${tile.value}${tile.cut?' crossed out':''}`}>{tile.value}</button>)}
    </div>
    <p className="board-last-cut" aria-live="polite">{room.lastCut?<><strong>Last cut:</strong> {room.lastCut.value} by {room.lastCut.playerName}</>:<>No cuts yet</>}</p>
    <p className="form-note">{room.board.filter(x=>!x.cut).length} symbols remaining · Cut symbols never return during this round.</p>
    {room.notice && <div className="game-notice" role="status"><small>Latest game event</small>{room.notice.text}</div>}
  </Card>;
}
