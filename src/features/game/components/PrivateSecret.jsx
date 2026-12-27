'use client';
import { useState } from 'react';
export default function PrivateSecret({ secret }) {
  const [visible,setVisible] = useState(true);
  return <div className="secret-box"><span>Your secret</span><strong aria-label={visible?'Your secret symbol':'Secret hidden'}>{visible?secret:'••'}</strong><button type="button" className="secret-toggle" onClick={()=>setVisible(v=>!v)}>{visible?'Hide':'Show'}</button><small>Only visible to you</small></div>;
}
