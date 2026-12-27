import test from 'node:test';
import assert from 'node:assert/strict';
import { pollDelay } from '../src/features/room/hooks/polling.js';
import { mustTick } from '../src/server/room/service.js';
import { CONFIG } from '../src/features/game/engine/config.js';
import { tick } from '../src/features/game/engine/timers.js';
import { game, NOW } from './helpers/game.js';

const room = overrides => ({
  phase: 'turn', syncIntervalMs: 2800, turnId: 'a', serverNow: 1000,
  self: { id:'a', status:'active', isHost:true }, ...overrides
});
test('active player polls less without slowing an opponent waiting for their turn', () => {
  assert.equal(pollDelay({room: room()}),6000);
  assert.equal(pollDelay({room: room({turnId:'b'})}),2800);
  assert.equal(pollDelay({room: room({phase:'picking',self:{id:'a',needsPick:true}})}),6000);
  assert.equal(pollDelay({room: room({phase:'picking',self:{id:'a',needsPick:false}})}),2800);
});
test('stable idle and background clients use substantially fewer polls', () => {
  const lobby = room({phase:'lobby'});
  assert.equal(pollDelay({room:lobby,unchanged:3}),9000);
  assert.equal(pollDelay({room:lobby,hidden:true}),12000);
  assert.ok(12000 < CONFIG.disconnectMs/2);
  assert.ok(Math.ceil(60_000/9000) <= Math.ceil(60_000/4480)/2);
  assert.ok(Math.ceil(60_000/12000) <= Math.ceil(60_000/2800)/4);
  assert.equal(pollDelay({room:room({phase:'lobby',self:{id:'a',isHost:false}})}),4480);
});
test('deadlines and retries override slower background polling', () => {
  const near = room({deadline:3000});
  assert.equal(pollDelay({room:near,hidden:true,observedAt:2000,now:3000}),1100);
  assert.equal(pollDelay({room:room({deadline:3000,turnId:'b',self:{id:'a'}}),observedAt:2000,now:3000}),1700);
  assert.equal(pollDelay({room:room({deadline:900,serverNow:1000}),observedAt:2000,now:3000}),6000);
  assert.equal(pollDelay({room:near,failures:10,hidden:true}),30000);
  assert.equal(pollDelay({room:room({syncIntervalMs:450}),hidden:true}),450);
});
test('paused game only needs an authoritative tick for reconnect or handover', () => {
  const {state,players}=game(['1','2']);
  const time=NOW+CONFIG.disconnectMs+1000;
  const host=state.players.find(p=>p.id===state.hostId);
  const guest=players.find(p=>p!==host);
  host.lastSeen=NOW; guest.lastSeen=time;
  state.deadline=time+10000;
  assert.equal(mustTick(state,time),true);
  assert.equal(tick(state,time),true);
  assert.ok(state.pause);
  assert.equal(mustTick(state,time+1000),false);
  // An expiry with a connected successor must advance.
  guest.lastSeen=state.pause.until;
  assert.equal(mustTick(state,state.pause.until),true);
  // A reconnect before expiry must resume immediately.
  host.lastSeen=time+1000;
  assert.equal(mustTick(state,time+1000),true);
});
