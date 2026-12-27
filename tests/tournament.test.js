import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, joinRoom, getRoom, roomAction } from '../src/server/room/service.js';
import { memoryStore } from '../src/server/storage/memory-store.js';
import { newTournament, recordTournamentResult, tournamentView } from '../src/features/tournament/engine/tournament.js';
import { tick } from '../src/features/game/engine/timers.js';
import { createIdentity } from '../src/server/room/identity.js';
import { newRoom, join } from '../src/server/room/model.js';
import { startRound } from '../src/features/game/engine/round.js';

const settings = { mode:'numbers', count:8, seconds:20,pickSeconds:20, boardOrder:'ordered', lives:1 };
const scores = room => Object.fromEntries(room.tournament.scores.map(p=>[p.name, p.wins]));

async function setup(rounds = 2) {
  const a = await createRoom('Bilal',2,rounds);
  const code=a.room.code;
  const b = await joinRoom(code,'Ali');
  return {a,b,code};
}
async function playRound({a,b,code}, previousRound, winner, forgedSettings=settings) {
  const start=await roomAction(code,a.token,{kind:'start',round:previousRound,settings:forgedSettings});
  assert.equal(start.phase,'picking');
  assert.equal(start.tournament.currentRound,previousRound+1);
  assert.equal(start.tournament.completedRounds,previousRound);
  assert.equal(start.reveal,null);
  assert.ok(start.players.every(p=>!('secret' in p)&&!('tokenHash' in p)));
  await Promise.all([roomAction(code,a.token,{kind:'pick',round:start.round,phaseId:start.phaseId,value:'1'}),roomAction(code,b.token,{kind:'pick',round:start.round,phaseId:start.phaseId,value:'2'})]);
  let view=await getRoom(code,a.token);
  assert.equal(view.phase,'turn');
  // Let the non-winning player cut their opponent's secret. If the winner has first turn, make one safe cut.
  if (view.turnId===winner.room.self.id) {
    view=await roomAction(code,winner.token,{kind:'cut',round:view.round,phaseId:view.phaseId,value:'3'});
  }
  const loser=winner===a?b:a;
  assert.equal(view.turnId,loser.room.self.id);
  const action={kind:'cut',round:view.round,phaseId:view.phaseId,value:winner===a?'1':'2'};
  // Duplicate/racing request cannot score twice.
  await Promise.all([roomAction(code,loser.token,action),roomAction(code,loser.token,action)]);
  return getRoom(code,a.token);
}

test('tournament requires a valid fixed round count; regular creation remains unchanged',async()=>{
  for (const value of [0,1,21,2.5,false,{},'bad']) assert.throws(()=>newTournament(value),/Choose between/);
  assert.equal((await createRoom('Normal')).room.tournament,null);
  const {a}=await setup(3);
  assert.equal(a.room.tournament.totalRounds,3);
  assert.equal(a.room.tournament.rosterLocked,false);
  assert.equal(a.room.tournament.complete,false);
});

test('scores once per round, settings and roster lock, and highest wins named champion',async()=>{
  const series=await setup(), {a,b,code}=series;
  await assert.rejects(roomAction(code,b.token,{kind:'start',round:0,settings}),/Only the host/);
  const first=await playRound(series,0,a);
  assert.deepEqual(scores(first),{Bilal:1,Ali:0});
  assert.equal(first.tournament.rosterLocked,true);
  assert.equal(first.tournament.completedRounds,1);
  assert.equal(first.tournament.complete,false);
  assert.deepEqual(first.tournament.championIds,[]);
  const c=await joinRoom(code,'Late Player');
  assert.equal(c.room.self.status,'spectator');
  assert.ok(!c.room.tournament.scores.some(p=>p.name==='Late Player'));
  const second=await playRound(series,1,a,{mode:'letters',count:40,seconds:100,pickSeconds:90});
  assert.deepEqual(second.settings,settings);
  assert.deepEqual(scores(second),{Bilal:2,Ali:0});
  assert.equal(second.tournament.completedRounds,2);
  assert.equal(second.tournament.complete,true);
  assert.deepEqual(second.tournament.championIds,[a.room.self.id]);
  await assert.rejects(roomAction(code,a.token,{kind:'start',round:2,settings}),/tournament has ended/);
  const stored=(await memoryStore.get(code)).state;
  assert.equal(stored.tournament.results.length,2);
});

test('equal highest positive wins yield all tied champions, for every viewer',async()=>{
  const series=await setup(), {a,b,code}=series;
  await playRound(series,0,a);
  const last=await playRound(series,1,b);
  assert.deepEqual(scores(last),{Bilal:1,Ali:1});
  assert.deepEqual(new Set(last.tournament.championIds),new Set([a.room.self.id,b.room.self.id]));
  assert.deepEqual((await getRoom(code,b.token)).tournament,last.tournament);
});

test('a withdrawal between rounds preserves earned wins and ends the series early without a champion',async()=>{
  const series=await setup(3), {a,b,code}=series;
  await playRound(series,0,b);
  await roomAction(code,b.token,{kind:'leave',round:1});
  const room=await getRoom(code,a.token);
  assert.equal(room.tournament.endedEarly,true);
  assert.equal(room.tournament.complete,false);
  assert.deepEqual(scores(room),{Bilal:0,Ali:1});
  assert.equal(room.tournament.scores.find(p=>p.name==='Ali').withdrawn,true);
  assert.deepEqual(room.tournament.championIds,[]);
  await joinRoom(code,'New contender');
  await assert.rejects(roomAction(code,a.token,{kind:'start',round:1,settings}),/At least two connected/);
});

test('timed automatic cuts score the round through the same path as manual cuts',()=>{
  const now=10000, {player:a}=createIdentity('Bilal',now), {player:b}=createIdentity('Ali',now);
  const state=newRoom('TEST01',a,now,2,2); join(state,b);
  startRound(state,a.id,settings,now,()=>0);
  tick(state,state.deadline,()=>0); // both pick first available symbol
  const cutter=state.turnId;
  tick(state,state.deadline,()=>0); // auto-cut that very symbol
  assert.equal(state.phase,'result');
  assert.notEqual(state.winnerId,cutter);
  assert.equal(tournamentView(state).completedRounds,1);
  tick(state,now+50000,()=>0);
  assert.equal(tournamentView(state).completedRounds,1);
});

test('no-winner results count as played rounds without granting a fake champion',()=>{
  const tournament=newTournament(2);
  tournament.roster=[{id:'a',name:'A'},{id:'b',name:'B'}];
  const state={tournament,phase:'result',players:[{id:'a',status:'active'},{id:'b',status:'active'}]};
  recordTournamentResult(tournament,1,null);
  recordTournamentResult(tournament,1,'a'); // cannot double-score or rewrite completed round
  recordTournamentResult(tournament,2,null);
  assert.equal(tournamentView(state).complete,true);
  assert.equal(tournamentView(state).completedRounds,2);
  assert.deepEqual(tournamentView(state).championIds,[]);
});

test('the public room HTTP handlers create tournaments and enforce host control, secrecy and valid round choices',async()=>{
  const { POST:entry }=await import('../src/app/api/room/route.js');
  const { POST:act, GET:load }=await import('../src/app/api/room/[code]/route.js');
  const request=(path,body,token)=>new Request('http://localhost'+path,{method:body?'POST':'GET',headers:{...(body?{'content-type':'application/json'}:{}),...(token?{authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const invalid=await entry(request('/api/room',{kind:'create',name:'Invalid',playerLimit:2,tournamentRounds:21}));
  assert.equal(invalid.status,400);
  const created=await entry(request('/api/room',{kind:'create',name:'Bilal',playerLimit:2,tournamentRounds:2}));
  assert.equal(created.status,200);
  const a=await created.json(), code=a.room.code;
  assert.equal(a.room.tournament.totalRounds,2);
  const b=await (await entry(request('/api/room',{kind:'join',name:'Ali',code}))).json();
  const path='/api/room/'+code, context={params:Promise.resolve({code})};
  const forbidden=await act(request(path,{kind:'start',round:0,settings},b.token),context);
  assert.equal(forbidden.status,400);
  const first=await (await act(request(path,{kind:'start',round:0,settings},a.token),context)).json();
  assert.equal(first.phase,'picking');
  for (const [player,value] of [[a,'1'],[b,'2']]) {
    const picked=await act(request(path,{kind:'pick',round:1,phaseId:first.phaseId,value},player.token),context);
    assert.equal(picked.status,200);
  }
  const view=await (await load(request(path,null,a.token),context)).json();
  assert.equal(view.phase,'turn');
  assert.equal(view.self.secret,'1');
  assert.equal(view.reveal,null);
  assert.ok(view.players.every(p=>!('secret' in p)&&!('tokenHash' in p)));
  assert.ok(view.tournament.scores.every(p=>!('secret' in p)&&!('tokenHash' in p)));
  const isA=view.turnId===a.room.self.id;
  const result=await (await act(request(path,{kind:'cut',round:1,phaseId:view.phaseId,value:isA?'2':'1'},isA?a.token:b.token),context)).json();
  assert.equal(result.phase,'result');
  assert.equal(result.tournament.completedRounds,1);
  assert.equal(result.tournament.scores.reduce((n,p)=>n+p.wins,0),1);
});
