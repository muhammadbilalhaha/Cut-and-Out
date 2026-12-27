// Local-only orchestration of the same engine used by online rooms.
import { random, choose } from '../../game/engine/random.js';
import { startRound } from '../../game/engine/round.js';
import { pick, cut } from '../../game/engine/actions.js';
import { uncut } from '../../game/engine/board.js';
import { MAX_BOTS, survivalLevel } from './survival.js';

export const HUMAN_ID = 'local-player';
export const BOT_ID = 'local-bot';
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
    winnerId:null, pause:null, story:[], survival, botSchedule:null,
  };
}

// This decision function gets only uncut board values and the bot's own secret.
// It cannot see, infer from hidden state, or deliberately target a human secret.
export function chooseBotCut(values, ownSecret, rng = random) {
  const safeFromSelf = values.filter(value => value !== ownSecret);
  return choose(safeFromSelf.length ? safeFromSelf : values, rng);
}

// Schedule thinking independently of the symbols: all bots start thinking at
// once, but each gets an individual deadline-bounded pick time. Larger games
// spread actions over a compact window instead of serial 19 x 3s waiting.
function schedulePhase(state, now, rng) {
  if (state.botSchedule?.phaseId === state.phaseId) return;
  const actions = [];
  // Leave a little margin for browser timer jitter, without changing the
  // authoritative pick/turn deadline. The engine always handles timeout.
  const available = Math.max(0, state.deadline - now - 100);
  const range = (min, max) => [Math.min(min,available), Math.min(max,available)];
  if (['picking','repicking'].includes(state.phase)) {
    const ids = state.pending.filter(id => id !== HUMAN_ID);
    const [min,max] = ids.length <= 4 ? range(1500,3000) : range(1200,3300);
    const span = max-min+1;
    for (let i=0; i<ids.length; i++) {
      // Nonoverlapping slots produce distinct, jittered times even if the
      // random source returns the same number for every bot.
      const low=min+Math.floor(i*span/ids.length);
      const high=Math.max(low,min+Math.floor((i+1)*span/ids.length)-1);
      actions.push({ kind:'bot-pick', playerId:ids[i], at:now+Math.min(max,low+rng(high-low+1)) });
    }
  } else if (state.phase === 'turn' && state.turnId !== HUMAN_ID) {
    const living=state.players.filter(p=>p.status==='active').length;
    const humanOut=state.players.find(p=>p.id===HUMAN_ID).status==='out';
    const [min,max]=living>10 ? range(800,1500) : living>5 ? range(1100,2100) :
      humanOut ? range(1000,1800) : range(1500,3000);
    actions.push({kind:'bot-cut',playerId:state.turnId,at:now+min+rng(max-min+1)});
  }
  state.botSchedule={phaseId:state.phaseId,actions};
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
  // Schedule each independent bot pick without resolving it immediately.
  schedulePhase(next, now, rng);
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
  if (!['picking','repicking','turn'].includes(state.phase)) return null;
  const plan=state.botSchedule?.phaseId===state.phaseId ? state.botSchedule.actions : [];
  const action=plan.find(item => item.kind==='bot-pick'
    ? state.pending.includes(item.playerId)
    : state.turnId===item.playerId);
  return { ...(action ?? {kind:'timeout',at:state.deadline}), matchId:state.matchId,
    round:state.round, phaseId:state.phaseId };
}

// Guard delayed callbacks against a new phase, round, match or an already
// completed bot pick (individual picks do not increment phaseId).
function samePhase(state, expected) {
  return state.round===expected.round && state.phaseId===expected.phaseId &&
    (expected.matchId==null || state.matchId===expected.matchId);
}
function sameEvent(a,b) {
  return a && b && a.kind===b.kind && a.at===b.at && a.playerId===b.playerId;
}

export function runBotEvent(state, event, now, rng = random) {
  if (!event || !samePhase(state,event)) return state;
  const due=nextBotEvent(state);
  if (!sameEvent(due,event) || now<due.at) return state;
  const next=structuredClone(state);
  if (['picking','repicking'].includes(next.phase)) {
    if (now>=next.deadline) {
      // Sleep/throttled tab: the original deadline is authoritative. Make
      // all still-pending automatic picks once, including the human if needed.
      for (const id of [...next.pending]) pick(next,id,choose(uncut(next),rng).value,now);
    } else {
      // Catch up only due bot choices. Future bot thinking times are preserved.
      // Each chooses independently from the same visible board, never secrets.
      const scheduled=next.botSchedule?.actions ?? [];
      for (const action of scheduled) {
        if (action.kind!=='bot-pick' || action.at>now || !next.pending.includes(action.playerId)) continue;
        pick(next,action.playerId,choose(uncut(next),rng).value,now);
      }
    }
  } else if (next.phase==='turn' && next.turnId!==HUMAN_ID) {
    const ownSecret=next.players.find(p=>p.id===next.turnId).secret;
    const values=uncut(next).map(tile=>tile.value);
    cut(next,next.turnId,chooseBotCut(values,ownSecret,rng),now,rng);
  } else if (next.phase==='turn' && next.turnId===HUMAN_ID) {
    cut(next,HUMAN_ID,choose(uncut(next),rng).value,now,rng,true);
  } else {
    return state;
  }
  schedulePhase(next,now,rng);
  updateSurvival(next);
  return next;
}

export function playHuman(state, kind, value, expected, now, rng = random) {
  if (!samePhase(state,expected)) return state;
  const due=nextBotEvent(state);
  // Process due bot picks without swallowing a valid human pick that occurs
  // at the same instant. If time expired or the phase changed, the old user
  // action is stale and must not affect the following phase.
  const current=due && now>=due.at ? runBotEvent(state,due,now,rng) : state;
  if (!samePhase(current,expected)) return current;
  const next=structuredClone(current);
  if (kind==='pick' && next.pending.includes(HUMAN_ID)) pick(next,HUMAN_ID,value,now);
  else if (kind==='cut' && next.turnId===HUMAN_ID) cut(next,HUMAN_ID,value,now,rng);
  else return current;
  schedulePhase(next,now,rng);
  updateSurvival(next);
  return next;
}

export function botThinking(state) {
  if (['picking','repicking'].includes(state.phase)) {
    const picks=state.botSchedule?.actions.filter(action=>action.kind==='bot-pick')??[];
    const pending=picks.filter(action=>state.pending.includes(action.playerId));
    if (!picks.length) return null;
    if (picks.length===1) {
      const name=state.players.find(p=>p.id===picks[0].playerId)?.name??'Computer';
      return pending.length ? `${name} is thinking…` : `${name} has chosen`;
    }
    return `Bots picking · ${picks.length-pending.length}/${picks.length} ready`;
  }
  if (state.phase==='turn' && state.turnId!==HUMAN_ID)
    return `${state.players.find(p=>p.id===state.turnId)?.name??'Computer'} is thinking…`;
  return null;
}

// Only the human's own secret reaches shared presentation components.
export function botView(state, now) {
  const self = state.players.find(p => p.id === HUMAN_ID);
  return {
    ...Object.fromEntries(['matchId','phase','round','phaseId','settings','board','order','turnId','deadline','winnerId','lastCut','lastHit','notice','survival'].map(key => [key,state[key]])),
    pendingCount: state.pending.length, botThinking:botThinking(state), pauseUntil: null, serverNow: now,
    players: state.players.map(({ id, name, status, wins, colorSlot, lives }) => ({ id, name, status, wins, colorSlot, lives, connected:true })),
    self: { id: self.id, name:self.name, status:self.status, lives:self.lives, secret:self.status === 'active' ? self.secret : null,
      needsPick:state.pending.includes(self.id), isHost:true },
    reveal: state.phase === 'result' ? state.order.map(id => {
      const p = state.players.find(p => p.id === id);
      return { id, name:p.name, symbol:p.lastSecret, winner:state.winnerId === id };
    }) : null,
    story: state.phase === 'result' ? state.story : null,
  };
}
