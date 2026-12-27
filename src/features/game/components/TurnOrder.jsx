'use client';
import { useEffect, useRef } from 'react';
import LifeIndicator from './LifeIndicator';
import { playerColor } from '../../room/utils/playerColor';

export default function TurnOrder({ room }) {
  const strip=useRef(null);
  const currentId=room.phase==='turn'&&!room.pauseUntil?room.turnId:null;
  const ordered=room.order.map((id,index)=>({p:room.players.find(x=>x.id===id),index})).filter(x=>x.p);
  const watchers=room.players.filter(p=>p.status==='spectator').length;
  useEffect(()=>{
    const box=strip.current,row=box?.querySelector('.current')??box?.querySelector('[data-self="true"]');
    if(!row)return;
    const bounds=box.getBoundingClientRect(),target=row.getBoundingClientRect();
    if(target.left<bounds.left)box.scrollLeft+=target.left-bounds.left-8;
    else if(target.right>bounds.right)box.scrollLeft+=target.right-bounds.right+8;
  },[currentId,room.phase]);
  return <section className="turn-order" aria-label="Turn order">
    <div className="turn-order-head"><h2>Turn order <span>{ordered.length}</span></h2><div className="turn-order-nav">
      <button type="button" aria-label="Scroll to earlier players" onClick={()=>strip.current.scrollBy({left:-260,behavior:'smooth'})}>‹</button>
      <button type="button" aria-label="Scroll to later players" onClick={()=>strip.current.scrollBy({left:260,behavior:'smooth'})}>›</button>
    </div></div>
    <ol className="turn-order-strip" ref={strip}>{ordered.map(({p,index})=><li key={p.id} style={playerColor(p)}
       data-player={p.name} data-self={p.id===room.self.id} aria-current={p.id===currentId?'true':undefined}
       className={`player-row turn-seat ${p.id===currentId?'current':''} ${p.status==='out'?'is-out':''}`}>
      <span className="seat-index">{String(index+1).padStart(2,'0')}</span>
      <div className="seat-details"><strong title={p.name}>{p.name}{p.id===room.self.id?' (you)':''}</strong>
        <div className="seat-life"><small>{p.id===currentId?'CURRENT TURN':p.status==='out'?'OUT':!p.connected?'OFFLINE':' '}</small>
          {p.status!=='spectator' && <LifeIndicator player={p} settings={room.settings}/>}</div></div>
    </li>)}</ol>
    {watchers>0&&<p className="watcher-count">{watchers} watching</p>}
  </section>;
}
