import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, joinRoom, roomAction, getRoom } from '../src/server/room/service.js';
import { game, NOW } from './helpers/game.js';
import { tick } from '../src/features/game/engine/timers.js';
import { cut } from '../src/features/game/engine/actions.js';
import { validateSettings } from '../src/features/game/engine/config.js';

test('20-player room: concurrent joins, picks and consistent seats and colors',async()=>{
  const a=await createRoom('Host',20), code=a.room.code;
  const guests=await Promise.all(Array.from({length:19},(_,i)=>joinRoom(code,'Guest '+(i+1))));
  const all=[a,...guests];
  const start=await roomAction(code,a.token,{kind:'start',round:0,settings:{mode:'numbers',count:40,seconds:200,pickSeconds:90}});
  assert.equal(start.order.length,20);assert.equal(start.playerLimit,20);
  assert.equal(new Set(start.players.map(p=>p.colorSlot)).size,20);
  await Promise.all(all.map((p,i)=>roomAction(code,p.token,{kind:'pick',round:1,phaseId:start.phaseId,value:String(i+1)})));
  const views=await Promise.all(all.map(p=>getRoom(code,p.token)));
  assert.ok(views.every(v=>v.phase==='turn'&&v.order.length===20&&v.turnId===views[0].turnId));
  assert.equal(new Set(views.map(v=>v.self.secret)).size,20);
  assert.ok(views.every(v=>v.players.every(p=>!('secret' in p))));
  const actor=all.find(p=>p.room.self.id===views[0].turnId);
  await roomAction(code,actor.token,{kind:'cut',round:1,phaseId:views[0].phaseId,value:'40'});
  const after=await Promise.all(all.map(p=>getRoom(code,p.token)));
  assert.ok(after.every(v=>v.lastCut.value==='40'&&v.lastCut.playerId===actor.room.self.id));
  assert.equal(new Set(after.map(v=>v.turnId)).size,1);
});
test('host cap is enforced and extra player spectates',async()=>{
  const a=await createRoom('A',2),code=a.room.code;
  await joinRoom(code,'B');const c=await joinRoom(code,'C');
  assert.equal(c.room.self.status,'spectator');
  const start=await roomAction(code,a.token,{kind:'start',round:0,settings:{mode:'mixed',count:10,seconds:20,pickSeconds:20}});
  assert.equal(start.order.length,2);
  await assert.rejects(createRoom('Bad',21),/player limit/);
});
test('timer limits separately enforced',()=>{
  const s={mode:'numbers',count:20,seconds:200,pickSeconds:90};
  assert.equal(validateSettings(s,2).seconds,200);
  assert.throws(()=>validateSettings({...s,seconds:201},2),/turn timer/);
  assert.throws(()=>validateSettings({...s,pickSeconds:91},2),/secret pick timer/);
});
test('explicit leave awards sole survivor immediately',async()=>{
  const a=await createRoom('Host',2),code=a.room.code,b=await joinRoom(code,'Guest');
  await roomAction(code,a.token,{kind:'start',round:0,settings:{mode:'numbers',count:10,seconds:20,pickSeconds:20}});
  await roomAction(code,b.token,{kind:'leave',round:1});
  const result=await getRoom(code,a.token);
  assert.equal(result.phase,'result');assert.equal(result.winnerId,a.room.self.id);assert.equal(result.players[0].wins,1);
});
test('prolonged disconnect awards sole connected survivor',()=>{
  const {state,ids,players}=game(['1','2']);
  players[0].lastSeen=NOW+61000;state.deadline=NOW+100000;
  assert.ok(tick(state,NOW+61000));
  assert.equal(state.phase,'result');assert.equal(state.winnerId,ids[0]);assert.equal(players[0].wins,1);
});
test('only newest cut recorded',()=>{
  const {state,ids}=game(['1','2','3']);
  cut(state,ids[0],'4',NOW);assert.equal(state.lastCut.value,'4');
  cut(state,ids[1],'5',NOW);assert.equal(state.lastCut.value,'5');
});
