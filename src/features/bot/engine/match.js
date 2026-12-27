// Local-only orchestration of the same engine used by online rooms.
import { random, choose } from '../../game/engine/random.js';
import { startRound } from '../../game/engine/round.js';
import { pick, cut } from '../../game/engine/actions.js';
import { uncut } from '../../game/engine/board.js';
import { MAX_BOTS, survivalLevel } from './survival.js';

export const HUMAN_ID = 'local-player';
export const BOT_ID = 'local-bot';
const BOT_DELAY_MS = 900;
export const botId = index => index === 0 ? BOT_ID : `local-bot-${index+1}`;

function botRoster(name, now, count, previous = []) {
  const used = new Set([name.toLowerCase()]);
  return Array.from({ length: count }, (_, index) => {
    const id = botId(index), colorSlot = index + 1;
    let botName = count === 1 ? 'Computer' : `Computer ${index+1}`;
    while (used.has(botName.toLowerCase())) botName += ' Bot';
    used.add(botName.toLowerCase());
    return {
      id, name: botName, colorSlot, status:'lobby', secret:null, lastSecret:null,
      wins:previous.find(p => p.id === id)?.wins ?? 0, joinedAt:now+colorSlot, lastSeen:now,
    };
  });
}

export function createBotMatch(name, now, options = {}) {
  const clean = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 24) throw new Error('Enter a display name of 1–24 characters.');
  const survival = options.mode === 'survival' ? { level:1, streak:0 } : null;
  const botCount = survival ? 1 : Number(options.botCount ?? 1);
  if (!Number.isInteger(botCount) || botCount < 1 || botCount > MAX_BOTS)
    throw new Error('Choose between 1 and 19 bots.');
  const human = {
    id:HUMAN_ID, name:clean, colorSlot:0, status:'lobby', secret:null, lastSecret:null,
    wins:0, joinedAt:now, lastSeen:now,
  };
  return {
    players: [human, ...botRoster(clean, now, botCount)],
    matchId:globalThis.crypto.randomUUID?.() ?? Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8,'0')).join(''), playerLimit:botCount+1, hostId:HUMAN_ID, phase:'lobby', phaseId:0, round:0,
    board:[], order:[], pending:[], settings:null, deadline:null, turnId:null,
    winnerId:null, pause:null, story:[], survival,
  };
}

// This decision function gets only uncut board values and the bot's own secret.
// It cannot see, infer from hidden state, or deliberately target a human secret.
export function chooseBotCut(values, ownSecret, rng = random) {
  const safeFromSelf = values.filter(value => value !== ownSecret);
  return choose(safeFromSelf.length ? safeFromSelf : values, rng);
}

function botPick(state, now, rng) {
  if (!['picking','repicking'].includes(state.phase)) return;
  // Each bot selects independently from the same visible uncut board.
  // Duplicate secrets are intentionally allowed; we do not inspect prior picks.
  const botIds = state.pending.filter(id => id !== HUMAN_ID);
  for (const id of botIds) pick(state, id, choose(uncut(state), rng).value, now);
}

function updateSurvival(state) {
  if (state.survival && state.phase === 'result' && state.winnerId === HUMAN_ID)
    state.survival.streak = state.survival.level;
}

export function startBotRound(state, settings, now, rng = random) {
  const next = structuredClone(state);
  if (next.survival) {
    if (next.phase === 'result') {
      if (next.winnerId !== HUMAN_ID) throw new Error('Start a new survival run after losing a level.');
      next.survival.level++;
    }
    const level = survivalLevel(next.survival.level, next.settings ?? settings);
    const human = next.players.find(p => p.id === HUMAN_ID);
    next.players = [human, ...botRoster(human.name, now, level.botCount, next.players)];
    next.playerLimit = level.botCount + 1;
    settings = level.settings;
  }
  // Local players are continuously present; disconnection rules are irrelevant.
  for (const p of next.players) p.lastSeen = now;
  startRound(next, HUMAN_ID, settings, now, rng);
  // Every bot chooses independently, before any human secret is selected.
  botPick(next, now, rng);
  updateSurvival(next);
  return next;
}

// Normal mode: replay the same round with a fresh board and fresh secrets.
// A reset is not a completed round: no score or history is recorded for it.
export function resetBotRound(state, now, rng = random) {
  if (state.survival || !['picking','repicking','turn'].includes(state.phase))
    throw new Error('Only an active normal round can be reset.');
  const next = structuredClone(state);
  next.phase = 'lobby';
  next.round--;
  return startBotRound(next, state.settings, now, rng);
}

export function nextBotEvent(state) {
  if (state.phase === 'turn' && state.turnId !== HUMAN_ID && state.turnId !== null) {
    return { kind: 'bot-cut', at: Math.min(state.deadline, state.deadline - state.settings.seconds * 1000 + (state.players.find(p => p.id === HUMAN_ID).status === 'out' ? 220 : state.playerLimit >= 5 ? 400 : BOT_DELAY_MS)),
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
    const ownSecret = next.players.find(p => p.id === next.turnId).secret;
    const values = uncut(next).map(tile => tile.value);
    cut(next, next.turnId, chooseBotCut(values, ownSecret, rng), now, rng);
  } else if (['picking','repicking'].includes(next.phase)) {
    // Same automatic selection behavior as online mode.
    for (const id of [...next.pending]) pick(next, id, choose(uncut(next), rng).value, now);
  } else if (next.phase === 'turn' && next.turnId === HUMAN_ID) {
    cut(next, HUMAN_ID, choose(uncut(next), rng).value, now, rng, true);
  } else {
    return state;
  }
  botPick(next, now, rng);
  updateSurvival(next);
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
  updateSurvival(next);
  return next;
}

// Only the human's own secret reaches shared presentation components.
export function botView(state, now) {
  const self = state.players.find(p => p.id === HUMAN_ID);
  return {
    ...Object.fromEntries(['matchId','phase','round','phaseId','settings','board','order','turnId','deadline','winnerId','lastCut','notice','survival'].map(key => [key,state[key]])),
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
