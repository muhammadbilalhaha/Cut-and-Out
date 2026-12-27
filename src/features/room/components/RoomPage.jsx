'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useRoom from '../hooks/useRoom';
import useGameSound from '../../../shared/sound/useGameSound';
import useMatchHistory from '../../history/hooks/useMatchHistory';
import RoomForm from './RoomForm';
import TournamentStatus from '../../tournament/components/TournamentStatus';
import RoomHeader from './RoomHeader';
import PlayerList from './PlayerList';
import RoundSettings from './RoundSettings';
import GameStage from '../../game/components/GameStage';
import HitFeedback from '../../game/components/HitFeedback';
import Victory from '../../game/components/Victory';
import SecretReveal from '../../game/components/SecretReveal';
import RoundStory from '../../game/components/RoundStory';
import Alert from '../../../shared/components/Alert';

export default function RoomPage({ code }) {
  const router = useRouter();
  const { token, room, ready, error, busy, offline, send, joined } = useRoom(code);
  useGameSound(room);
  useMatchHistory(room);
  async function exit(kind) { if (await send(kind)) router.push('/'); }
  if (!ready) return <p className="loading">Opening room…</p>;
  if (!token) return <div className="join-page"><Alert>{error}</Alert><RoomForm initialCode={code} onJoined={joined}/><Link href="/">← Back to home</Link></div>;
  if (!room) return <div className="join-page"><p>Connecting to room {code}…</p>{offline && <Alert>Connection unavailable. Retrying…</Alert>}</div>;
  const setup = ['lobby','result'].includes(room.phase);
  if (!setup) return <GameStage key={room.round} room={room} busy={busy} offline={offline} error={error} send={send} onLeave={()=>exit('leave')} onClose={()=>exit('close')}/>;
  return <div className="room-page">
    {room.phase==='result' && (room.lastHit || room.self.status==='out') && <div className="result-hit-feedback"><HitFeedback room={room}/></div>}
    <RoomHeader room={room} busy={busy} onLeave={()=>exit('leave')} onClose={()=>exit('close')}/>
    <Alert variant="info">{offline?'Connection interrupted. Reconnecting…':''}</Alert>
    <Alert>{error}</Alert>
    <PlayerList room={room}/>
    <div className="room-grid"><div className="room-main">
      {room.phase==='result' && <Victory room={room} busy={busy||offline} onRematch={()=>send('rematch')}/>}
      <TournamentStatus room={room}/>
      {!room.tournament?.complete && !room.tournament?.endedEarly && <div id="next-round"><RoundSettings key={room.round} room={room} busy={busy||offline} onStart={settings=>send('start',{settings})}/></div>}
      {room.phase==='result' && <><SecretReveal reveal={room.reveal}/><RoundStory story={room.story} reveal={room.reveal}/></>}
    </div></div>
  </div>;
}
