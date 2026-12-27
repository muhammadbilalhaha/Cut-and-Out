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
  cutter.status = 'out';
  cutter.secret = null;
  const hit = owners.filter(p => p.id !== id);
  for (const p of hit) p.secret = null;
  const hitNames = owners.map(p => p.id === id ? 'their own secret' : p.name + '’s secret').join(', ');
  const text = `${cutter.name} ${automatic ? 'auto-cut' : 'cut'} ${value}, hit ${hitNames}, and is OUT!`;
  notify(state, text);
  recordStory(state, 'hit', text, id);
  if (finishIfNeeded(state)) return;
  if (hit.length === 1 && oldSecret !== value && uncut(state).some(s => s.value === oldSecret)) {
    hit[0].secret = oldSecret;
    hit[0].lastSecret = oldSecret;
    advanceTurn(state, id, now);
  } else if (hit.length) {
    beginRepick(state, hit.map(p => p.id), id, now, rng);
  } else {
    advanceTurn(state, id, now);
  }
}
