import test from 'node:test';
import assert from 'node:assert/strict';
import { game, NOW, rng } from './helpers/game.js';
import { tick, handleHost } from '../src/features/game/engine/timers.js';
import { pick, cut } from '../src/features/game/engine/actions.js';
import { leave } from '../src/features/game/engine/leave.js';
import { letter, addSymbols, uncut } from '../src/features/game/engine/board.js';

test('initial timeout assigns each player one valid secret',()=>{
  const {state,players}=game(['1','2','3'],10,false);
  tick(state,NOW+20001,rng);
  assert.equal(state.phase,'turn');assert.equal(state.pending.length,0);
  for (const p of players) assert.ok(uncut(state).some(t=>t.value===p.secret));
});
test('manual pick then timeout never replaces that choice',()=>{
  const {state,ids,players}=game(['1','2','3'],10,false);
  pick(state,ids[0],'8',NOW);
  assert.throws(()=>pick(state,ids[0],'6',NOW));
  tick(state,NOW+20001,rng);
  assert.equal(players[0].secret,'8');
});
test('Auto Cut uses exactly same elimination rule',()=>{
  const {state,ids,players}=game();
  const chosen=uncut(state).findIndex(t=>t.value==='2');
  tick(state,NOW+20001,()=>chosen);
  assert.equal(players[0].status,'out');assert.equal(players[1].secret,'1');
  assert.equal(state.turnId,ids[1]);
});
test('auto-repick only fills unresolved assignments',()=>{
  const {state,ids,players}=game(['1','2','2']);
  cut(state,ids[0],'2',NOW,rng);
  pick(state,ids[1],'5',NOW);
  tick(state,NOW+20001,rng);
  assert.equal(players[1].secret,'5');assert.ok(players[2].secret);
  assert.equal(state.phase,'turn');
});
test('alphabet labels continue after Z, mixed labels are unique',()=>{
  assert.equal(letter(25),'Z');assert.equal(letter(26),'AA');
  const {state}=game(['A','B'],26,true,'letters');addSymbols(state,4,rng);
  assert.ok(state.board.some(t=>t.value==='AA'));
  assert.equal(new Set(state.board.map(x=>x.value)).size,30);
});
test('host disconnect pauses then transfers without revealing secret',()=>{
  const {state,ids,players}=game();
  players[1].lastSeen=NOW+40000;players[2].lastSeen=NOW+40000;
  const previous=state.turnId;
  assert.ok(handleHost(state,NOW+40000));assert.ok(state.pause);
  players[1].lastSeen=NOW+65001;
  handleHost(state,NOW+65001);
  assert.equal(state.hostId,ids[1]);assert.equal(state.pause,null);
  assert.equal(state.turnId,previous);assert.equal(players[0].secret,'1');
});
test('host reconnect resumes same phase and remaining time',()=>{
  const {state,players}=game();
  state.deadline=NOW+60000;
  players[1].lastSeen=NOW+40000;
  handleHost(state,NOW+40000);
  players[0].lastSeen=NOW+42000;
  handleHost(state,NOW+42000);
  assert.equal(state.pause,null);assert.equal(state.deadline,NOW+62000);
});
test('voluntary leave does not cross out shared symbol',()=>{
  const {state,ids,players}=game(['1','1','3']);
  leave(state,ids[0],NOW);
  assert.equal(players[0].status,'left');assert.equal(players[1].secret,'1');
  assert.ok(uncut(state).some(t=>t.value==='1'));
  assert.equal(state.turnId,ids[1]);
});
test('final manual pick cancels picking deadline and immediately starts the turn deadline',()=>{
  const {state,ids}=game(['1','2','3'],10,false);
  const pickDeadline=state.deadline;
  const lastPick=NOW+5000;
  pick(state,ids[0],'1',NOW+1000);
  pick(state,ids[1],'2',NOW+3000);
  assert.equal(state.phase,'picking');
  assert.equal(state.deadline,pickDeadline);
  pick(state,ids[2],'3',lastPick);
  assert.equal(state.phase,'turn');
  assert.equal(state.pending.length,0);
  assert.equal(state.deadline,lastPick+state.settings.seconds*1000);
  assert.ok(state.turnId);
});
