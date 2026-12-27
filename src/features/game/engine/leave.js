import { assertPlayer, activePlayers, eligible } from './players.js';
import { advanceTurn, finishIfNeeded, notify } from './turn.js';
import { completePicking } from './round.js';
import { recordStory } from './story.js';

export function leave(state, id, now) {
  const p = assertPlayer(state, id);
  const wasTurn = state.turnId === id;
  const wasActive = p.status === 'active';
  p.status = 'left';
  p.lives = 0;
  p.secret = null;
  state.pending = state.pending.filter(pid => pid !== id);
  if (!eligible(state).length) { state.phase = 'closed'; state.deadline = null; return; }
  notify(state, `${p.name} left the room.`);
  if (wasActive && state.phase !== 'result') recordStory(state, 'leave', `${p.name} left and forfeited.`, id);
  if (wasActive && ['turn','picking','repicking'].includes(state.phase)) {
    if (finishIfNeeded(state)) return;
    if (wasTurn) advanceTurn(state, id, now);
    else if (['picking','repicking'].includes(state.phase)) completePicking(state, now);
  }
}
