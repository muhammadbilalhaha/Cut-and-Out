'use client';
import { useEffect } from 'react';
import RoomHeader from '../../room/components/RoomHeader';
import TurnOrder from './TurnOrder';
import GameBoard from './GameBoard';
import TournamentStatus from '../../tournament/components/TournamentStatus';
import Alert from '../../../shared/components/Alert';

export default function GameStage({ room, busy, offline, error, send, onLeave, onClose }) {
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[]);
  return <div className="game-stage" data-phase={room.phase}>
    <RoomHeader compact room={room} busy={busy} onLeave={onLeave} onClose={onClose}/>
    <div className="game-stage-inner">
      <Alert variant="info">{offline?'Connection interrupted. Reconnecting…':''}</Alert>
      <Alert>{error}</Alert>
      <TournamentStatus room={room} compact/>
      <TurnOrder room={room}/>
      <GameBoard room={room} busy={busy||offline} onAction={send}/>
    </div>
  </div>;
}
