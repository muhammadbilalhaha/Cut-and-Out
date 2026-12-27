// Local-only orchestration of the same engine used by online rooms.
import { random, choose } from '../../game/engine/random.js';
import { startRound } from '../../game/engine/round.js';
import { pick, cut } from '../../game/engine/actions.js';
import { uncut } from '../../game/engine/board.js';

export const HUMAN_ID = 'local-player';
export const BOT_ID = 'local-bot';
const BOT_DELAY_MS = 900;

export function createBotMatch(name, now) {
  const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 24) throw new Error('Enter a display name of 1–24 characters.');
  const botName = clean.toLowerCase() === 'computer' ? 'Computer Bot' : 'Computer';
  const player = (id, playerName, colorSlot) => ({
    id, name: playerName, colorSlot, status: 'lobby', secret: null,
    lastSecret: null, wins: 0, joinedAt: now + colorSlot, lastSeen: now,
  });
  return {
    players: [player(HUMAN_ID, clean, 0), player(BOT_ID, botName, 1)],
    playerLimit: 2, hostId: HUMAN_ID, phase: 'lobby', phaseId: 0, round: 0,
    board: [], order: [], pending: [], settings: null, deadline: null,
    turnId: null, winnerId: null, pause: null, story: [],
  };
}

// This decision function gets only uncut board values and the bot's own secret.
// It cannot see, infer from hidden state, or deliberately target a human secret.
export function chooseBotCut(values, ownSecret, rng = random) {
  const safeFromSelf = values.filter(value => value !== ownSecret);
  return choose(safeFromSelf.length ? safeFromSelf : values, rng);
}

function botPick(state, now, rng) {
  if (['picking', 'repicking'].includes(state.phase) && state.pending.includes(BOT_ID)) {
    pick(state, BOT_ID, choose(uncut(state), rng).value, now);
  }
}

export function startBotRound(state, settings, now, rng = random) {
  const next = structuredClone(state);
  // Both local players are continuously present; disconnection rules are irrelevant.
  for (const p of next.players) p.lastSeen = now;
  startRound(next, HUMAN_ID, settings, now, rng);
  // Bot chooses independently, before any human secret is selected.
  botPick(next, now, rng);
  return next;
}

export function nextBotEvent(state) {
  if (state.phase === 'turn' && state.turnId === BOT_ID) {
    return { kind: 'bot-cut', at: Math.min(state.deadline, state.deadline - state.settings.seconds * 1000 + BOT_DELAY_MS),
      round: state.round, phaseId: state.phaseId };
  }
  if (['picking', 'repicking', 'turn'].includes(state.phase)) {
    return { kind: 'timeout', at: state.deadline, round: state.round, phaseId: state.phaseId };
  }
  return null;
}

// Guard against a delayed button or timeout running against a different turn.
function samePhase(state, expected) {
  return state.round === expected.round && state.phaseId === expected.phaseId;
}

export function runBotEvent(state, event, now, rng = random) {
  if (!event || !samePhase(state, event)) return state;
  const due = nextBotEvent(state);
  if (!due || due.kind !== event.kind || now < due.at) return state;
  const next = structuredClone(state);
  if (event.kind === 'bot-cut') {
    const ownSecret = next.players.find(p => p.id === BOT_ID).secret;
    const values = uncut(next).map(tile => tile.value);
    cut(next, BOT_ID, chooseBotCut(values, ownSecret, rng), now, rng);
  } else if (['picking','repicking'].includes(next.phase)) {
    // Same automatic selection behavior as online mode.
    for (const id of [...next.pending]) pick(next, id, choose(uncut(next), rng).value, now);
  } else if (next.phase === 'turn' && next.turnId === HUMAN_ID) {
    cut(next, HUMAN_ID, choose(uncut(next), rng).value, now, rng, true);
  } else {
    return state;
  }
  botPick(next, now, rng);
  return next;
}

export function playHuman(state, kind, value, expected, now, rng = random) {
  if (!samePhase(state, expected)) return state;
  const due = nextBotEvent(state);
  if (due && now >= due.at) return runBotEvent(state, due, now, rng);
  const next = structuredClone(state);
  if (kind === 'pick' && next.pending.includes(HUMAN_ID)) pick(next, HUMAN_ID, value, now);
  else if (kind === 'cut' && next.turnId === HUMAN_ID) cut(next, HUMAN_ID, value, now, rng);
  else return state;
  botPick(next, now, rng);
  return next;
}

// Only the human's own secret reaches shared presentation components.
export function botView(state, now) {
  const self = state.players.find(p => p.id === HUMAN_ID);
  return {
    ...Object.fromEntries(['phase','round','phaseId','settings','board','order','turnId','deadline','winnerId','lastCut','notice'].map(key => [key,state[key]])),
    pendingCount: state.pending.length, pauseUntil: null, serverNow: now,
    players: state.players.map(({ id, name, status, wins, colorSlot }) => ({ id, name, status, wins, colorSlot, connected:true })),
    self: { id: self.id, name:self.name, status:self.status, secret:self.status === 'active' ? self.secret : null,
      needsPick:state.pending.includes(self.id), isHost:true },
    reveal: state.phase === 'result' ? state.order.map(id => {
      const p = state.players.find(p => p.id === id);
      return { id, name:p.name, symbol:p.lastSecret, winner:state.winnerId === id };
    }) : null,
    story: state.phase === 'result' ? state.story : null,
  };
}
