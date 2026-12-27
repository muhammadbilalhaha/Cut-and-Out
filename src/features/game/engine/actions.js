import { assertPlayer, activePlayers } from './players.js';
import { uncut } from './board.js';
import { random } from './random.js';
import { recordStory } from './story.js';
import { beginRepick, completePicking } from './round.js';
import { advanceTurn, finishIfNeeded, notify } from './turn.js';

export function pick(state, id, value, now) {
  const player = assertPlayer(state, id);
  if (!['picking', 'repicking'].includes(state.phase) || !state.pending.includes(id))
    throw new Error('You do not need to pick a symbol now.');
  const target = uncut(state).find(item => item.value === value);
  if (!target) throw new Error('Choose a symbol that has not been cut.');
  player.secret = value;
  player.lastSecret = value;
  state.pending = state.pending.filter(pid => pid !== id);
  completePicking(state, now);
}

export function cut(state, id, value, now, rng = random, automatic = false) {
  const cutter = assertPlayer(state, id);
  if (state.phase !== 'turn' || state.turnId !== id || cutter.status !== 'active')
    throw new Error('It is not your turn.');
  const tile = uncut(state).find(item => item.value === value);
  if (!tile) throw new Error('That symbol has already been cut.');
  const owners = activePlayers(state).filter(p => p.secret === value);
  const oldSecret = cutter.secret;
  tile.cut = true;
  state.lastCut = { value, playerId: id, playerName: cutter.name };
  if (!owners.length) {
    const text = `${cutter.name} ${automatic ? 'auto-cut' : 'cut'} ${value}. Safe!`;
    notify(state, text);
    recordStory(state, 'safe', text, id);
    advanceTurn(state, id, now);
    return;
  }
  const maxLives = state.settings.lives ?? 1;
  cutter.lives = Math.max(0, (cutter.lives ?? maxLives) - 1);
  const eliminated = cutter.lives === 0;
  if (eliminated) {
    cutter.status = 'out';
    cutter.secret = null;
  }
  // If the cutter survives, their existing uncut secret stays private.
  // All survivors whose secret was cut must repick (including self-hits).
  const hit = owners.filter(p => p.status === 'active');
  for (const p of hit) p.secret = null;
  state.lastHit = { id:state.phaseId, playerId:id, playerName:cutter.name,
    remainingLives:cutter.lives, maxLives, eliminated };
  const hitNames = owners.map(p => p.id === id ? 'their own secret' : p.name + '’s secret').join(', ');
  const consequence = eliminated ? 'is OUT!' : `lost a life (${cutter.lives}/${maxLives} remaining).`;
  const text = `${cutter.name} ${automatic ? 'auto-cut' : 'cut'} ${value}, hit ${hitNames}, and ${consequence}`;
  notify(state, text);
  recordStory(state, 'hit', text, id);
  if (finishIfNeeded(state)) return;
  if (eliminated && hit.length === 1 && oldSecret !== value && uncut(state).some(s => s.value === oldSecret)) {
    hit[0].secret = oldSecret;
    hit[0].lastSecret = oldSecret;
    advanceTurn(state, id, now);
  } else if (hit.length) {
    beginRepick(state, hit.map(p => p.id), id, now, rng);
  } else {
    advanceTurn(state, id, now);
  }
}
