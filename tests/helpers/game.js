import { newRoom } from '../../src/server/room/model.js';
import { createIdentity } from '../../src/server/room/identity.js';
import { startRound } from '../../src/features/game/engine/round.js';
import { pick } from '../../src/features/game/engine/actions.js';
export const NOW = 100_000;
export const rng = () => 0;
export function game(secrets = ['1','2','3'], count = 10, choose = true, mode = 'numbers') {
  const identities = secrets.map((_,i) => createIdentity(`P${i+1}`, NOW));
  const state = newRoom('ABC234', identities[0].player, NOW);
  state.players.push(...identities.slice(1).map(x=>x.player));
  startRound(state, state.hostId, {mode,count,seconds:20,pickSeconds:20}, NOW, rng);
  if (choose) {
    for (let i=0;i<identities.length;i++) pick(state, identities[i].player.id, secrets[i], NOW);
    // Make the first named player the cutter for deterministic scenario tests.
    state.order = identities.map(x=>x.player.id);
    state.turnId = state.order[0];
  }
  return { state, ids:identities.map(x=>x.player.id), players:state.players };
}
