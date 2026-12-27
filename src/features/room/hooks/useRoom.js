'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { api, sessionKey } from './api';

export default function useRoom(code) {
  const [token, setToken] = useState(null);
  const [room, setRoom] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const lock = useRef(false);
  const current = useRef(null);

  const accept = useCallback(data => {
    if (!data || data.revision < (current.current?.revision ?? 0)) return;
    current.current = data;
    setRoom(data);
  }, []);

  const reset = useCallback(() => {
    sessionStorage.removeItem(sessionKey(code));
    current.current = null; setRoom(null); setToken(null);
  }, [code]);

  useEffect(() => {
    setToken(sessionStorage.getItem(sessionKey(code)));
    setReady(true);
  }, [code]);

  useEffect(() => {
    if (!token) return;
    let stopped = false, timeout, controller, failures = 0;
    async function poll() {
      controller = new AbortController();
      try {
        const data = await api(`/api/room/${code}`, { token, signal: controller.signal });
        if (!stopped) { accept(data); setOffline(false); failures = 0; }
      } catch (err) {
        if (stopped || err.name === 'AbortError') return;
        if ([401, 404].includes(err.status)) { setError(err.message); reset(); return; }
        setOffline(true);
        failures++;
      }
      if (!stopped) {
        const snapshot = current.current;
        const interval = snapshot?.syncIntervalMs ?? 2800;
        const normal = ['lobby','result'].includes(snapshot?.phase) ? Math.max(900, interval * 1.6) : interval;
        const delay = failures ? Math.max(normal, Math.min(30000, 2000 * 2 ** Math.min(failures, 4))) : normal;
        timeout = setTimeout(poll, delay);
      }
    }
    poll();
    return () => { stopped = true; clearTimeout(timeout); controller?.abort(); };
  }, [code, token, accept, reset]);

  async function send(kind, values = {}) {
    if (lock.current || !token || !current.current) return false;
    lock.current = true; setBusy(true); setError('');
    try {
      const latest = current.current;
      const result = await api(`/api/room/${code}`, { token, body: { kind, round: latest.round, phaseId: latest.phaseId, ...values } });
      if (result.left || result.closed) { reset(); return true; }
      accept(result); setOffline(false); return true;
    } catch (err) {
      setError(err.message);
      if ([401, 404].includes(err.status)) reset();
      return false;
    } finally { lock.current = false; setBusy(false); }
  }
  function joined(nextToken, data) {
    setError(''); setToken(nextToken); accept(data);
  }
  return { token, room, ready, error, busy, offline, send, joined, reset };
}
