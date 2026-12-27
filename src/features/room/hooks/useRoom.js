'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { api, sessionKey } from './api';
import { pollDelay } from './polling';

export default function useRoom(code) {
  const [token, setToken] = useState(null);
  const [room, setRoom] = useState(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const lock = useRef(false);
  const current = useRef(null);
  const observedAt = useRef(0);
  const reschedule = useRef(null);

  const accept = useCallback(data => {
    if (!data || data.revision < (current.current?.revision ?? 0)) return;
    current.current = data;
    observedAt.current = Date.now();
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
    let stopped = false, timeout, controller, failures = 0, unchanged = 0;
    let inFlight = false;
    function schedule() {
      if (stopped || inFlight) return;
      clearTimeout(timeout);
      timeout = setTimeout(poll, pollDelay({
        room: current.current, hidden: document.hidden, failures, unchanged,
        observedAt: observedAt.current,
      }));
    }
    function refresh() {
      if (stopped || inFlight) return;
      clearTimeout(timeout);
      poll();
    }
    function visibility() {
      if (document.hidden) schedule();
      else refresh(); // immediately catch up on returning to the game
    }
    function moved() {
      unchanged = 0;
      schedule(); // action already returned fresh state; don't duplicate its read
    }
    async function poll() {
      if (stopped || inFlight) return;
      inFlight = true;
      controller = new AbortController();
      try {
        const before = current.current?.revision;
        const data = await api(`/api/room/${code}`, { token, signal: controller.signal });
        if (!stopped) {
          unchanged = data.revision === before ? unchanged + 1 : 0;
          accept(data); setOffline(false); failures = 0;
        }
      } catch (err) {
        if (stopped || err.name === 'AbortError') return;
        if ([401, 404].includes(err.status)) {
          stopped = true; setError(err.message); reset(); return;
        }
        setOffline(true);
        failures++;
      } finally {
        inFlight = false;
        schedule();
      }
    }
    reschedule.current = moved;
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', refresh);
    // A join response already includes its initial snapshot.
    if (current.current) schedule();
    else poll();
    return () => {
      stopped = true; clearTimeout(timeout); controller?.abort();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', refresh);
      if (reschedule.current === moved) reschedule.current = null;
    };
  }, [code, token, accept, reset]);

  async function send(kind, values = {}) {
    if (lock.current || !token || !current.current) return false;
    lock.current = true; setBusy(true); setError('');
    try {
      const latest = current.current;
      const result = await api(`/api/room/${code}`, { token, body: { kind, round: latest.round, phaseId: latest.phaseId, ...values } });
      if (result.left || result.closed) { reset(); return true; }
      accept(result); setOffline(false); reschedule.current?.(); return true;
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
