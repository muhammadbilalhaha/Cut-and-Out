'use client';
import {useEffect,useRef} from 'react';
import Card from '../../../shared/components/Card';
import LifeIndicator from '../../game/components/LifeIndicator';
import { playerColor } from '../utils/playerColor';
import { playerInitials } from '../utils/playerInitials';

export default function PlayerList({ room }) {
  const positions = new Map(room.order.map((id,i)=>[id,i+1]));
  const currentId = room.phase==='turn' && !room.pauseUntil ? room.turnId : null;
  const roster = useRef(null);
  useEffect(()=>{
    const box=roster.current, row=box?.querySelector('.current');
    if (!row) return;
    const bounds=box.getBoundingClientRect(), target=row.getBoundingClientRect();
    if (target.top<bounds.top) box.scrollTop+=target.top-bounds.top;
    else if (target.bottom>bounds.bottom) box.scrollTop+=target.bottom-bounds.bottom;
  },[currentId]);
  const list = [...room.players].sort((a,b)=>(positions.get(a.id)??999)-(positions.get(b.id)??999));
  return <Card className="player-card"><div className="section-heading"><h2>Players</h2><span className="pill"><span className="roster-count">{room.players.length} in room</span><span className="roster-limit"> · {room.playerLimit} active limit</span></span></div>
    <ul ref={roster} className="player-list">{list.map(p=><li key={p.id} style={playerColor(p)} aria-current={p.id===currentId?'true':undefined} data-player={p.name} className={`player-row ${p.id===currentId?'current':''} ${p.status==='out'?'is-out':''}`}>
      <span className="position">{positions.get(p.id)||'–'}</span><span className="avatar" aria-hidden="true">{playerInitials(p.name)}</span>
      <div className="player-name"><strong>{p.name}{p.id===room.self.id?' (you)':''}</strong>
      <small>{p.id===currentId?'Current turn':p.status==='out'?(p.connected?'OUT':'OUT · Disconnected'):!p.connected?'Disconnected':p.status==='spectator'?'Spectator':p.status==='active'?'Playing':'Ready'}{p.id===room.hostId?' · Host':''}</small>
      {room.settings && p.status!=='spectator' && <LifeIndicator player={p} settings={room.settings}/>}</div>
      <span className="score" aria-label={`${p.wins} round wins`} title="Round wins">{p.wins} <small>win{p.wins===1?'':'s'}</small></span>
    </li>)}</ul>
  </Card>;
}
