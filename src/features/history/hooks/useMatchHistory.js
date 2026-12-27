'use client';
import { useEffect } from 'react';
import { browserHistoryStorage, HISTORY_CHANGED, makeHistoryRecord, recordHistory } from '../engine/history.js';

export default function useMatchHistory(room, {mode, matchId, level} = {}) {
  useEffect(() => {
    const entry = makeHistoryRecord(room, {mode, matchId, level});
    if (entry && recordHistory(browserHistoryStorage(), entry)) {
      window.dispatchEvent(new Event(HISTORY_CHANGED));
    }
  }, [room, mode, matchId, level]);
}
