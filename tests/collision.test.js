import test from 'node:test';
import assert from 'node:assert/strict';
import { game, NOW, rng } from './helpers/game.js';
import { cut, pick } from '../src/features/game/engine/actions.js';
import { activePlayers } from '../src/features/game/engine/players.js';
import { uncut } from '../src/features/game/engine/board.js';

test('harmless cut advances exactly one turn',()=>{
  const { state,ids }=game();
  cut(state,ids[0],'8',NOW,rng);
  assert.equal(state.turnId,ids[1]);assert.equal(activePlayers(state).length,3);
  assert.ok(state.board.find(t=>t.value==='8').cut);
});
test('single other hit transfers cutter old secret',()=>{
  const {state,ids,players}=game();
  cut(state,ids[0],'2',NOW,rng);
  assert.equal(players[0].status,'out');assert.equal(players[0].secret,null);
  assert.equal(players[1].secret,'1');assert.equal(players[2].secret,'3');
  assert.equal(state.turnId,ids[1]);
});
test('self-only hit eliminates cutter',()=>{
  const {state,ids,players}=game();
  cut(state,ids[0],'1',NOW,rng);
  assert.equal(players[0].status,'out');assert.equal(players[1].secret,'2');
  assert.equal(state.turnId,ids[1]);
});
test('self-hit with another owner triggers private replacement',()=>{
  const {state,ids,players}=game(['1','1','3']);
  cut(state,ids[0],'1',NOW,rng);
  assert.equal(state.phase,'repicking');assert.deepEqual(state.pending,[ids[1]]);
  assert.equal(players[0].status,'out');assert.equal(players[1].status,'active');
  pick(state,ids[1],'3',NOW);
  assert.equal(players[1].secret,'3');assert.equal(players[2].secret,'3');
  assert.equal(state.phase,'turn');assert.equal(state.turnId,ids[1]);
});
test('multiple other hits allow independent duplicate replacement',()=>{
  const {state,ids,players}=game(['1','2','2']);
  cut(state,ids[0],'2',NOW,rng);
  assert.equal(state.phase,'repicking');assert.deepEqual(state.pending,ids.slice(1));
  assert.throws(()=>pick(state,ids[1],'2',NOW),/not been cut/);
  pick(state,ids[1],'3',NOW);pick(state,ids[2],'3',NOW);
  assert.equal(players[1].secret,players[2].secret);
  assert.equal(state.turnId,ids[1]);
});
test('transfer may produce duplicate',()=>{
  const {state,ids,players}=game(['1','2','1']);
  cut(state,ids[0],'2',NOW,rng);
  assert.equal(players[1].secret,'1');assert.equal(players[2].secret,'1');
});
test('refill never restores cut symbols',()=>{
  const {state,ids}=game(['1','2','2']);
  for (const tile of state.board) if (!['1','2'].includes(tile.value)) tile.cut=true;
  cut(state,ids[0],'2',NOW,rng);
  assert.ok(uncut(state).length>=4);
  assert.equal(new Set(state.board.map(t=>t.value)).size,state.board.length);
  assert.ok(state.board.find(t=>t.value==='2').cut);
  assert.ok(uncut(state).every(t=>t.value==='1'||Number(t.value)>10));
});
test('last survivor wins and score only increments once',()=>{
  const {state,ids,players}=game(['1','2']);
  cut(state,ids[0],'2',NOW,rng);
  assert.equal(state.phase,'result');assert.equal(state.winnerId,ids[1]);
  assert.equal(players[1].wins,1);assert.throws(()=>cut(state,ids[1],'1',NOW,rng));
  assert.equal(players[1].wins,1);
});
