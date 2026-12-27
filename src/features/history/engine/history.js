// Browser-local result history. Deliberately never stores a board, reveal symbols,
// room invitation, authentication token, hidden picks or raw game state.
export const HISTORY_KEY = 'cut-and-out-match-history-v1';
export const HISTORY_LIMIT = 100;
export const HISTORY_CHANGED = 'cut-and-out-history-changed';
const MODES = new Set(['online', 'tournament', 'bot', 'survival']);
const OUTCOMES = new Set(['win', 'loss', 'draw', 'spectated']);
const MAX_PLAYERS = 20;
const LABEL_LIMIT = 24;

function label(value) {
  return typeof value === 'string' ? value.trim().slice(0, LABEL_LIMIT) : '';
}

function names(items) {
  if (!Array.isArray(items)) return [];
  return items.map(label).filter(Boolean).slice(0, MAX_PLAYERS);
}

function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max ? value : null;
}

// An independent allowlist also protects the reader from malformed or older data.
function sanitize(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (typeof entry.id !== 'string' || !entry.id || entry.id.length > 160 ||
      !MODES.has(entry.mode) || !OUTCOMES.has(entry.outcome)) return null;
  const round = integer(entry.round, 1, Number.MAX_SAFE_INTEGER);
  const date = integer(entry.date, 1, 8_640_000_000_000_000);
  if (!round || !date || !label(entry.player)) return null;
  const result = {
    id: entry.id, mode: entry.mode, outcome: entry.outcome, date, round,
    player: label(entry.player),
    opponents: names(entry.opponents),
    winner: label(entry.winner) || null,
  };
  if (entry.mode === 'survival') {
    const level = integer(entry.level, 1, Number.MAX_SAFE_INTEGER);
    if (level) result.level = level;
  }
  if (entry.mode === 'tournament') {
    const total = integer(entry.totalRounds, 2, 20);
    if (total) result.totalRounds = total;
    if (entry.seriesComplete === true) {
      result.seriesComplete = true;
      result.champions = names(entry.champions);
    }
  }
  return result;
}

/** Build a single safe result record from the player's already-authorized room view. */
export function makeHistoryRecord(room, { mode, matchId, level } = {}, now = Date.now()) {
  if (room?.phase !== 'result' || !room.self?.id || !Array.isArray(room.order)) return null;
  const kind = mode ?? (room.tournament ? 'tournament' : 'online');
  const isLocal = kind === 'bot' || kind === 'survival';
  // Online memberships have unique IDs; local matches must supply a new random
  // match ID per session. No invitation code or player credential is required.
  const identity = isLocal ? matchId : room.self.id;
  if (typeof identity !== 'string' || !identity || identity.length > 100) return null;
  const participants = [...(Array.isArray(room.players) ? room.players : []),
    ...(Array.isArray(room.reveal) ? room.reveal : [])];
  const participantName = id => label(participants.find(p => p?.id === id)?.name);
  const played = room.order.includes(room.self.id);
  const winner = room.winnerId ? participantName(room.winnerId) : null;
  const outcome = !played ? 'spectated' : !room.winnerId ? 'draw' :
    room.winnerId === room.self.id ? 'win' : 'loss';
  const complete = room.tournament?.complete === true;
  const champions = complete ? (room.tournament.scores ?? [])
    .filter(p => room.tournament.championIds?.includes(p.id)).map(p => p.name) : [];
  return sanitize({
    id: `${kind}:${identity}:${room.round}`, mode: kind, round: room.round, date: now,
    player: room.self.name, winner, outcome,
    opponents: room.order.filter(id => id !== room.self.id).map(participantName),
    level, totalRounds: room.tournament?.totalRounds, seriesComplete: complete, champions,
  });
}

/** Recover gracefully from invalid JSON, tampering, disabled storage or old data. */
export function loadHistory(storage) {
  try {
    const parsed = JSON.parse(storage?.getItem(HISTORY_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.map(sanitize).filter(entry => {
      if (!entry || seen.has(entry.id)) return false;
      seen.add(entry.id);
      return true;
    }).slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

/** Duplicate polling results, React effects and remounts must not write again. */
export function recordHistory(storage, record) {
  const entry = sanitize(record);
  if (!storage || !entry) return false;
  const entries = loadHistory(storage);
  if (entries.some(item => item.id === entry.id)) return false;
  try {
    storage.setItem(HISTORY_KEY, JSON.stringify([entry, ...entries].slice(0, HISTORY_LIMIT)));
    return true;
  } catch {
    return false;
  }
}

export function clearHistory(storage) {
  if (!storage) return false;
  try {
    storage.removeItem(HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}

export function summarizeHistory(entries) {
  const result = { played: 0, wins: 0, losses: 0, draws: 0, spectated: 0 };
  for (const entry of entries) {
    if (entry.outcome === 'spectated') result.spectated++;
    else {
      result.played++;
      if (entry.outcome === 'win') result.wins++;
      else if (entry.outcome === 'loss') result.losses++;
      else if (entry.outcome === 'draw') result.draws++;
    }
  }
  return result;
}

export function browserHistoryStorage() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; }
  catch { return null; }
}
