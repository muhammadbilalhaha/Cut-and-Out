'use client';
import { useState } from 'react';
import Button from '../../../shared/components/Button';
import CopyIcon from '../../../shared/components/CopyIcon';
import ConfirmModal from '../../../shared/components/ConfirmModal';
import ThemeToggle from '../../../shared/components/ThemeToggle';
import SoundToggle from '../../../shared/sound/SoundToggle';
import { copyText } from '../utils/copyText';

export default function RoomHeader({ room, onLeave, onClose, busy, compact=false }) {
  const [copied, setCopied] = useState('');
  const [modal, setModal] = useState(null);
  const invite = typeof window === 'undefined' ? '/room/'+room.code : window.location.origin+'/room/'+room.code;
  async function copy(kind) {
    const value = kind==='code' ? room.code : invite;
    if (await copyText(value)) { setCopied(kind); setTimeout(()=>setCopied(''),1800); }
    else setModal({kind:'copy',value});
  }
  async function confirm() {
    const action = modal.kind==='leave' ? onLeave : onClose;
    setModal(null); await action();
  }
  return <div className={compact?"game-header":"room-top"}>
    {compact?<div className="game-topbar"><div className="game-brand">Cut <span>&amp;</span> Out <small>LIVE ROUND {room.round}</small></div><div className="game-topbar-right"><p className="your-identity">You: <strong>{room.self.name}</strong></p><div className="game-preferences"><SoundToggle/><ThemeToggle/></div></div></div>:
    <div className="room-heading"><p className="eyebrow">Private room · Up to {room.playerLimit} players</p>
      <div className="room-code-line"><h1 className="room-code">{room.code}</h1><button className="copy-code" type="button" onClick={()=>copy('code')} aria-label="Copy room code"><CopyIcon/></button><span className="copy-feedback" aria-live="polite">{copied==='code'?'Copied!':''}</span></div>
      <p className="your-identity">You: <strong>{room.self.name}</strong></p>
    </div>}
    <div className={`${compact?"game-actionbar room-actions":"room-actions"}${room.self.isHost?" room-actions--host":""}`}>
      {!compact && <Button variant="secondary" className="room-action-copy" onClick={()=>copy('invite')}><CopyIcon/>{copied==='invite'?'Copied!':'Copy invite link'}</Button>}
      <a className="button button--ghost" href="/how-to-play" target="_blank" rel="noopener noreferrer">Rules ↗</a>
      <Button variant="ghost" disabled={busy} onClick={()=>setModal({kind:'leave'})}>Leave</Button>
      {room.self.isHost && <Button variant="ghost" disabled={busy} onClick={()=>setModal({kind:'close'})}>Close room</Button>}
    </div>
    {!compact&&<div className="invite-panel"><span className="invite-label">Invite URL</span><span className="invite-address">{invite}</span><input aria-label="Invite URL" value={invite} readOnly onFocus={e=>e.target.select()}/><button type="button" className="copy-code" aria-label="Copy invite URL" onClick={()=>copy('invite')}><CopyIcon/></button></div>}
    {modal && <ConfirmModal title={modal.kind==='copy'?'Copy manually':modal.kind==='leave'?'Leave this room?':'Close this room?'}
      message={modal.kind==='copy'?'Select the text and copy it.':modal.kind==='leave'?'You will leave the room and forfeit any active round.':'This ends the room for everyone. This action cannot be undone.'}
      onCancel={()=>setModal(null)} confirmLabel={modal.kind==='leave'?'Leave room':'Close room'} onConfirm={modal.kind==='copy'?undefined:confirm} busy={busy}>
      {modal.kind==='copy' && <input className="manual-copy" readOnly value={modal.value} onFocus={e=>e.target.select()}/>}
    </ConfirmModal>}
  </div>;
}
