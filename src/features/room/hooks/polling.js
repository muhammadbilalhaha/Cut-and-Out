// Keep the opponent's turn responsive; reduce repetitive checks when we already
// have permission to act, while waiting in the lobby, and in background tabs.
export function pollDelay({ room, hidden = false, failures = 0, unchanged = 0,
  observedAt = Date.now(), now = Date.now() } = {}) {
  const base = room?.syncIntervalMs ?? 2800;
  // Local development has no hosted quota; keep it as responsive as before.
  const local = base < 1000;
  const idle = ['lobby', 'result'].includes(room?.phase);
  const picking = ['picking', 'repicking'].includes(room?.phase);
  const acting = !room?.pauseUntil && (
    (picking && room.self?.needsPick) || (room?.phase === 'turn' && room.turnId === room.self?.id)
  );
  const watching = ['out', 'spectator'].includes(room?.self?.status);
  let delay = idle ? Math.max(900, base * 1.6) : base;
  if (!local && room) {
    if (idle && room.self?.isHost) {
      delay = unchanged >= 2 ? 9000 : 6500;
    } else if (room.pauseUntil || acting || watching) {
      delay = Math.max(base, watching ? 5000 : 6000);
    }
    // Never pause presence completely. Remain comfortably below the server's
    // 35-second disconnect threshold whenever the browser allows timers.
    if (hidden) delay = Math.max(delay, 12000);
  }
  if (failures) return Math.max(delay, Math.min(30000, 2000 * 2 ** Math.min(failures, 4)));

  const deadline = room?.pauseUntil ?? room?.deadline;
  if (deadline != null && typeof room.serverNow === 'number' && deadline > room.serverNow) {
    const estimatedServerNow = room.serverNow + Math.max(0, now - observedAt);
    // Wake for an automatic pick/cut or host handover even if this client is
    // otherwise polling slowly. Give the current actor/host first chance;
    // avoid synchronizing every client's request at the exact same instant.
    const priority = room.self?.isHost || acting;
    const until = deadline - estimatedServerNow + (priority ? 100 : 700);
    delay = Math.min(delay, Math.max(700, until));
  }
  return Math.round(delay);
}
