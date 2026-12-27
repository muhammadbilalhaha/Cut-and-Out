'use client';
import { useEffect, useRef } from 'react';
import Button from './Button';

export default function ConfirmModal({ title, message, confirmLabel='Confirm', onCancel, onConfirm, busy, children }) {
  const dialog = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => { if (node.open) node.close(); };
  }, []);
  return <dialog ref={dialog} className="confirm-modal" aria-labelledby="confirm-title" onCancel={e=>{e.preventDefault();onCancel();}} onClick={e=>{if(e.target===e.currentTarget) onCancel();}}>
    <div className="modal-body"><span className="eyebrow">Cut &amp; Out</span><h2 id="confirm-title">{title}</h2><p>{message}</p>{children}
      <div className="modal-actions"><Button type="button" variant="secondary" onClick={onCancel} autoFocus>Cancel</Button>
      {onConfirm && <Button type="button" disabled={busy} onClick={onConfirm}>{confirmLabel}</Button>}</div>
    </div>
  </dialog>;
}
