import test from 'node:test';
import assert from 'node:assert/strict';
import { game, NOW, rng } from './helpers/game.js';
import { validateSettings } from '../src/features/game/engine/config.js';
import { cut, pick } from '../src/features/game/engine/actions.js';
import { startRound } from '../src/features/game/engine/round.js';
import { uncut } from '../src/features/game/engine/board.js';
import { roomView } from '../src/server/room/view.js';
import { createBotMatch,startBotRound,botView,HUMAN_ID } from '../src/features/bot/engine/match.js';
import { survivalLevel } from '../src/features/bot/engine/survival.js';
import { createRoom,joinRoom,roomAction,getRoom } from '../src/server/room/service.js';

const settings={mode:'numbers',count:10,seconds:20,pickSeconds:20,boardOrder:'ordered',lives:2};
function double(secrets) {
  const g=game(secrets);
  g.state.settings.lives=2;
  g.players.forEach(p=>p.lives=2);
  return g;
}
test('lives default to one, accept only one or two, equally assigned on round start',()=>{
  const {lives,...old}=settings;
  assert.equal(validateSettings(old,2).lives,1);
  assert.equal(validateSettings({...settings,lives:'2'},2).lives,2);
  for(const bad of [0,3,1.5,'bad']) assert.throws(()=>validateSettings({...settings,lives:bad},2),/1 or 2 lives/);
  const {state,players}=game(['1','2'],10,false);
  assert.ok(players.every(p=>p.lives===1));
  state.phase='result';
  startRound(state,state.hostId,settings,NOW,rng);
  assert.ok(players.every(p=>p.lives===2));
});
test('first other hit costs one life, keeps own uncut secret, victim repicks without secret transfer',()=>{
  const {state,ids,players}=double(['1','2','3']);
  const hitId=state.phaseId;
  cut(state,ids[0],'2',NOW,rng);
  assert.equal(players[0].lives,1);
  assert.equal(players[0].status,'active');
  assert.equal(players[0].secret,'1');
  assert.equal(players[1].lives,2);
  assert.equal(players[1].secret,null);
  assert.deepEqual(state.pending,[ids[1]]);
  assert.equal(state.phase,'repicking');
  assert.deepEqual(state.lastHit,{id:hitId,playerId:ids[0],playerName:players[0].name,remainingLives:1,maxLives:2,eliminated:false});
  assert.ok(!('secret' in roomView(state,players[2],NOW).players[0]));
  assert.deepEqual(roomView(state,players[2],NOW).lastHit,state.lastHit);
  pick(state,ids[1],'4',NOW);
  assert.equal(state.turnId,ids[1]);
  cut(state,ids[1],'8',NOW,rng);
  cut(state,ids[2],'9',NOW,rng);
  assert.equal(state.turnId,ids[0]);
  cut(state,ids[0],'4',NOW,rng);
  assert.equal(players[0].status,'out');assert.equal(players[0].lives,0);
  assert.equal(players[1].secret,'1');assert.equal(players[1].lives,2);
  assert.ok(state.lastHit.id>hitId);assert.equal(state.lastHit.eliminated,true);
});
test('shared self hit costs only one life and every affected survivor repicks, refilling if required',()=>{
  const {state,ids,players}=double(['1','1','1']);
  state.board.forEach(t=>{if(t.value!=='1') t.cut=true;});
  cut(state,ids[0],'1',NOW,rng,true);
  assert.equal(players[0].lives,1);assert.equal(players[0].status,'active');
  assert.deepEqual(state.pending,ids);
  assert.ok(uncut(state).length>=6);
  assert.ok(uncut(state).every(t=>Number(t.value)>10));
  for(const id of ids) pick(state,id,uncut(state)[0].value,NOW);
  assert.equal(state.phase,'turn');assert.equal(state.turnId,ids[1]);
});
test('two players: final knockout only after second hit; public event survives result; rematch resets',()=>{
  const {state,ids,players}=double(['1','2']);
  cut(state,ids[0],'2',NOW,rng);
  pick(state,ids[1],'3',NOW);
  cut(state,ids[1],'4',NOW,rng);
  cut(state,ids[0],'3',NOW,rng);
  assert.equal(state.winnerId,ids[1]);assert.equal(players[1].wins,1);
  assert.equal(state.phase,'result');assert.equal(state.lastHit.remainingLives,0);
  assert.equal(roomView(state,players[0],NOW).self.lives,0);
  startRound(state,state.hostId,settings,NOW,rng);
  assert.equal(state.lastHit,null);assert.ok(players.every(p=>p.lives===2));
});
test('bot and survival share settings and public life counters, never expose bot secrets',()=>{
  const match=startBotRound(createBotMatch('Human',NOW,{botCount:4}),settings,NOW,rng);
  assert.ok(match.players.every(p=>p.lives===2));
  const view=botView(match,NOW);
  assert.equal(view.self.lives,2);assert.ok(view.players.every(p=>p.lives===2&&!('secret' in p)));
  assert.equal(view.self.id,HUMAN_ID);
  assert.equal(survivalLevel(3,settings).settings.lives,2);
  const solo=startBotRound(createBotMatch('Human',NOW,{mode:'survival'}),settings,NOW,rng);
  assert.ok(solo.players.every(p=>p.lives===2));
});
test('online tournament locks lives, scores only last knockout and restores lives on rematch',async()=>{
  const a=await createRoom('Host',2,2);const code=a.room.code;
  const b=await joinRoom(code,'Guest');
  let room=await roomAction(code,a.token,{kind:'start',round:0,settings});
  const tokens={[a.room.self.id]:a.token,[b.room.self.id]:b.token};
  for(const [player,symbol] of [[a,'1'],[b,'2']]) await roomAction(code,player.token,{kind:'pick',round:1,phaseId:room.phaseId,value:symbol});
  room=await getRoom(code,a.token);
  const cutter=room.turnId,other=Object.keys(tokens).find(id=>id!==cutter);
  const otherSecret=other===a.room.self.id?'1':'2';
  room=await roomAction(code,tokens[cutter],{kind:'cut',round:1,phaseId:room.phaseId,value:otherSecret});
  assert.equal(room.self.lives,1);assert.equal(room.phase,'repicking');assert.equal(room.tournament.completedRounds,0);
  room=await roomAction(code,tokens[other],{kind:'pick',round:1,phaseId:room.phaseId,value:'3'});
  room=await roomAction(code,tokens[other],{kind:'cut',round:1,phaseId:room.phaseId,value:'4'});
  room=await roomAction(code,tokens[cutter],{kind:'cut',round:1,phaseId:room.phaseId,value:'3'});
  assert.equal(room.phase,'result');assert.equal(room.tournament.completedRounds,1);
  room=await roomAction(code,a.token,{kind:'start',round:1,phaseId:room.phaseId,settings:{...settings,lives:1}});
  assert.equal(room.settings.lives,2);assert.ok(room.players.every(p=>p.lives===2));
});

test('20-player two-life bot game completes with one survivor and finite valid board',async()=>{
  const {nextBotEvent,runBotEvent}=await import('../src/features/bot/engine/match.js');
  let n=54321;
  const random=max=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n%max;};
  let match=startBotRound(createBotMatch('Human',NOW,{botCount:19}),{...settings,count:40},NOW,random);
  for(let i=0;match.phase!=='result' && i<1500;i++){
    const event=nextBotEvent(match);
    assert.ok(event);
    match=runBotEvent(match,event,event.at,random);
    const uncutValues=new Set(uncut(match).map(t=>t.value));
    assert.ok(match.players.every(p=>p.status!=='active'||p.secret===null||uncutValues.has(p.secret)));
    assert.ok(match.players.every(p=>p.lives>=0&&p.lives<=2));
  }
  assert.equal(match.phase,'result');
  assert.equal(match.players.filter(p=>p.status==='active').length,1);
  assert.equal(match.players.filter(p=>p.status==='out'&&p.lives===0).length,19);
  assert.equal(match.players.reduce((sum,p)=>sum+p.wins,0),1);
});
