import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBotMatch, startBotRound, resetBotRound, botView, chooseBotCut, nextBotEvent, runBotEvent, playHuman, HUMAN_ID, BOT_ID } from '../src/features/bot/engine/match.js';
import { survivalLevel, readSurvivalBest, saveSurvivalBest, SURVIVAL_BEST_KEY } from '../src/features/bot/engine/survival.js';
import { random } from '../src/features/game/engine/random.js';

const settings = { mode:'numbers', count:4, seconds:10, pickSeconds:10 };
const first = () => 0;
const last = n => n - 1;
const start = rng => startBotRound(createBotMatch('Muhammad Bilal',0),settings,0,rng);
function botsPick(state,rng=last) {
  let next=state,event=nextBotEvent(state);
  while(event?.kind==='bot-pick') {
    next=runBotEvent(next,event,event.at,rng);
    event=nextBotEvent(next);
  }
  return next;
}
function humanPick(state,secret,now=state.deadline-state.settings.pickSeconds*1000+1,rng=last) {
  return botsPick(playHuman(state,'pick',secret,state,now,rng),rng);
}
const humanCut=(state,value,now=state.deadline-state.settings.seconds*1000+1,rng=last)=>playHuman(state,'cut',value,state,now,rng);

test('secret picks are delayed, independent and hidden; final pick starts turn immediately',() => {
  const game=start(last);
  assert.equal(game.players[1].secret,null);
  assert.deepEqual(game.pending,[HUMAN_ID,BOT_ID]);
  assert.equal(botView(game,0).botThinking,'Computer is thinking…');
  const due=nextBotEvent(game);
  assert.equal(due.kind,'bot-pick');
  assert.equal(due.at,3000);
  const chosen=playHuman(game,'pick','4',game,1,last); // human can pick while bot thinks
  assert.equal(chosen.phase,'picking');
  assert.equal(chosen.deadline,10000);
  assert.deepEqual(chosen.pending,[BOT_ID]);
  assert.deepEqual(nextBotEvent(chosen),due); // no re-roll or timer reset
  assert.equal(runBotEvent(chosen,due,due.at-1,last),chosen);
  const picked=runBotEvent(chosen,due,due.at,last);
  assert.equal(picked.phase,'turn');
  assert.equal(picked.deadline,13000);
  assert.deepEqual(picked.pending,[]);
  assert.equal(picked.players[0].secret,'4');
  assert.equal(picked.players[1].secret,'4'); // duplicates remain allowed
  assert.equal(botView(picked,3000).players[1].secret,undefined);
  assert.equal(botView(picked,3000).reveal,null);
  assert.equal(game.players[0].secret,null);
});

test('bot decisions are made from board and own secret, never the player secret',() => {
  const values=['1','2','3','4'];
  for(let i=0;i<3;i++) assert.notEqual(chooseBotCut(values,'2',()=>i),'2');
  assert.equal(chooseBotCut(['2'],'2',first),'2');
  const setup=start(first);
  const a=humanPick(setup,'1',1,first);
  const b=humanPick(setup,'3',1,first);
  assert.equal(a.turnId,BOT_ID);
  const event=nextBotEvent(a);
  assert.equal(event.at,a.deadline-a.settings.seconds*1000+1500);
  assert.equal(botView(a,event.at-1).botThinking,'Computer is thinking…');
  assert.equal(runBotEvent(a,event,event.at-1,first),a);
  const afterA=runBotEvent(a,event,event.at,first);
  const afterB=runBotEvent(b,event,event.at,first);
  assert.equal(afterA.lastCut.value,afterB.lastCut.value);
});

test('own cut and duplicate secret use original OUT rule, reveal secrets only after round, rematch keeps score',() => {
  const setup=start(last);
  const picked=humanPick(setup,'4');
  assert.equal(picked.turnId,HUMAN_ID);
  const result=humanCut(picked,'4');
  assert.equal(result.winnerId,BOT_ID);
  assert.equal(result.phase,'result');
  assert.equal(result.players[1].wins,1);
  assert.deepEqual(botView(result,3002).reveal.map(p=>p.symbol),['4','4']);
  const rematch=startBotRound(result,{...settings,mode:'mixed'},5000,last);
  assert.equal(rematch.round,2);
  assert.equal(rematch.players[1].wins,1);
  assert.equal(rematch.phase,'picking');
  assert.equal(botView(rematch,5000).reveal,null);
  assert.equal(rematch.board.map(t=>t.value).join(','),'1,A,2,B');
  assert.equal(nextBotEvent(rematch).at,8000);
});

test('pick timeout, stale event rejection and turn timeout work locally',() => {
  const setup=start(last);
  const event=nextBotEvent(setup);
  // Browser wakes after the original deadline: auto-pick all pending exactly once.
  const picked=runBotEvent(setup,event,10000,last);
  assert.equal(picked.phase,'turn');
  assert.equal(picked.players[0].secret,'4');
  assert.equal(picked.players[1].secret,'4');
  assert.equal(runBotEvent(picked,event,10001,last),picked);
  assert.equal(playHuman(picked,'pick','3',setup,10001,last),picked);
  const due=nextBotEvent(picked);
  const result=runBotEvent(picked,due,due.at,last);
  assert.equal(result.phase,'result');
  assert.equal(result.winnerId,BOT_ID);
});

test('manual cut received after deadline becomes automatic; stale repeated action cannot affect later phase',() => {
  const picked=humanPick(start(last),'2');
  const result=humanCut(picked,'1',picked.deadline);
  assert.equal(result.lastCut.value,'4');
  assert.equal(result.winnerId,BOT_ID);
  assert.equal(playHuman(result,'cut','1',picked,picked.deadline+1,last),result);
});

test('browser-compatible crypto RNG respects inclusive-exclusive range',() => {
  for(const n of [1,2,3,100,750]) for(let i=0;i<50;i++) {
    const value=random(n);
    assert.ok(Number.isInteger(value)&&value>=0&&value<n);
  }
});

test('up to 19 independent bots; 20 players with unique names, colors, ids and no exposed opponent secrets', () => {
  assert.throws(()=>createBotMatch('Alice', 0, {botCount:0}), /19 bots/);
  assert.throws(()=>createBotMatch('Alice', 0, {botCount:20}), /19 bots/);
  const initial=startBotRound(createBotMatch('Computer 1',0,{botCount:19}),{...settings,count:40,boardOrder:'ordered'},0,last);
  const game=botsPick(initial,last);
  assert.equal(game.players.length,20);
  for (const key of ['id','name','colorSlot']) assert.equal(new Set(game.players.map(p=>p[key])).size,20);
  assert.deepEqual(game.pending,[HUMAN_ID]);
  assert.ok(game.players.slice(1).every(p=>p.secret==='40'));
  assert.equal(game.board[0].value,'1');
  const view=botView(game,0);
  assert.ok(view.players.every(p=>!Object.hasOwn(p,'secret')&&!Object.hasOwn(p,'lastSecret')));
  assert.equal(view.reveal,null);
});

test('all simulated multi-bot matches complete using fair cuts, repicks and timeout handling',()=>{
  const seeded=seed=>n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  let repicks=0;
  for(let b of [2,5,12,19]) for(let seed=1;seed<=10;seed++) {
    const rng=seeded(seed);
    let game=startBotRound(createBotMatch('Alice',0,{botCount:b}),{...settings,count:(b+1)*2},0,rng);
    for(let step=0;step<900&&game.phase!=='result';step++) {
      const event=nextBotEvent(game);
      assert.ok(event);
      game=runBotEvent(game,event,event.at,rng);
      if(game.phase==='repicking') repicks++;
      if(game.phase!=='result') assert.ok(game.players.filter(p=>p.status==='active').every(p=>p.secret!==null||game.pending.includes(p.id)));
      assert.ok(game.players.filter(p=>p.status==='active'&&p.secret!==null).every(p=>game.board.some(t=>t.value===p.secret&&!t.cut)));
    }
    assert.equal(game.phase,'result');
    assert.equal(game.players.filter(p=>p.wins===1).length,1);
    assert.equal(botView(game,0).reveal.length,b+1);
  }
  assert.ok(repicks>0);
});

test('resets use the same settings, fresh secrets and board, retain score/round and reject stale actions',()=>{
  let game=humanPick(start(last),'4');
  const lost=humanCut(game,'4');
  const rematch=startBotRound(lost,{...lost.settings,boardOrder:'ordered'},5000,last);
  game=humanPick(rematch,'2');
  const reset=resetBotRound(game,9000,last);
  assert.equal(reset.matchId,game.matchId);
  assert.equal(reset.round,game.round);
  assert.ok(reset.phaseId>game.phaseId);
  assert.equal(reset.players[1].wins,1);
  assert.equal(reset.phase,'picking');
  assert.equal(reset.players[0].secret,null);
  assert.deepEqual(reset.settings,game.settings);
  assert.equal(playHuman(reset,'cut','1',game,9001,last),reset);
  assert.throws(()=>resetBotRound(lost,9001,last),/active normal round/);
});

test('survival starts at level 1 and advances only after a win; loss requires new run',()=>{
  const setup=startBotRound(createBotMatch('Alice',0,{mode:'survival'}),{mode:'numbers',boardOrder:'ordered'},0,first);
  assert.deepEqual(setup.survival,{level:1,streak:0});
  assert.equal(setup.playerLimit,2);
  assert.equal(setup.settings.count,20);
  assert.equal(setup.settings.seconds,25);
  assert.equal(setup.players[1].secret,null);
  const picked=humanPick(setup,'2',1,first);
  assert.equal(picked.players[1].secret,'1');
  const due=nextBotEvent(picked);
  const won=runBotEvent(picked,due,due.at,first);
  assert.equal(won.winnerId,HUMAN_ID);
  assert.deepEqual(won.survival,{level:1,streak:1});
  const level2=startBotRound(won,{mode:'letters'},due.at+1,last);
  assert.equal(level2.matchId,won.matchId);
  assert.deepEqual(level2.survival,{level:2,streak:1});
  assert.equal(level2.playerLimit,3);
  assert.equal(level2.settings.seconds,23);
  assert.equal(level2.settings.mode,'numbers'); // original run settings stay locked
  assert.equal(level2.settings.boardOrder,'ordered');
  assert.throws(()=>resetBotRound(level2,5000,last),/active normal round/);
  const humanTurn=humanPick(level2,'20',due.at+2,last);
  // Every player picked 20; human cuts that shared secret and becomes OUT.
  let finished=humanCut(humanTurn,'20');
  for(let i=0;i<100 && finished.phase!=='result';i++){
    const event=nextBotEvent(finished); finished=runBotEvent(finished,event,event.at,last);
  }
  assert.equal(finished.phase,'result');
  assert.notEqual(finished.winnerId,HUMAN_ID);
  assert.deepEqual(finished.survival,{level:2,streak:1});
  assert.throws(()=>startBotRound(finished,finished.settings,due.at+4,last),/new survival run/);
  assert.notEqual(createBotMatch('Alice',0,{mode:'survival'}).matchId,won.matchId);
});

test('survival progression caps bots and timers within engine limits',()=>{
  assert.equal(survivalLevel(1).botCount,1);
  assert.equal(survivalLevel(2).botCount,2);
  const max=survivalLevel(250,{ mode:'mixed',boardOrder:'ordered' });
  assert.equal(max.botCount,19);
  assert.equal(max.settings.count,60);
  assert.equal(max.settings.seconds,10);
  assert.equal(max.settings.pickSeconds,10);
  assert.equal(max.settings.boardOrder,'ordered');
  assert.throws(()=>survivalLevel(0),/Invalid/);
});

test('best streak persists monotonically; malformed storage and blocked storage are harmless',()=>{
  let raw='invalid';
  const storage={getItem:key=>{assert.equal(key,SURVIVAL_BEST_KEY);return raw;},setItem:(key,value)=>{assert.equal(key,SURVIVAL_BEST_KEY);raw=value;}};
  assert.equal(readSurvivalBest(storage),0);
  assert.equal(saveSurvivalBest(storage,3),3);
  assert.equal(saveSurvivalBest(storage,1),3);
  assert.equal(readSurvivalBest(storage),3);
  assert.equal(saveSurvivalBest(storage,8),8);
  assert.equal(raw,'8');
  const blocked={getItem:()=>{throw Error('blocked');},setItem:()=>{throw Error('blocked');}};
  assert.equal(saveSurvivalBest(blocked,2),2);
});

test('four bots pick at distinct bounded times, leaving the human deadline unchanged',()=>{
  const setup=startBotRound(createBotMatch('Alice',500,{botCount:4}),{...settings,count:10,boardOrder:'ordered'},500,last);
  let game=setup;
  const times=[];
  assert.equal(botView(game,500).botThinking,'Bots picking · 0/4 ready');
  for(let i=0;i<4;i++) {
    const event=nextBotEvent(game);
    assert.equal(event.kind,'bot-pick');
    assert.ok(event.at>=2000&&event.at<=3500);
    assert.ok(event.at<setup.deadline);
    times.push(event.at);
    const next=runBotEvent(game,event,event.at,last);
    assert.equal(next.pending.length,game.pending.length-1);
    assert.equal(next.deadline,setup.deadline);
    assert.equal(botView(next,event.at).botThinking,`Bots picking · ${i+1}/4 ready`);
    assert.equal(runBotEvent(next,event,setup.deadline,last),next); // stale callback cannot pick the next bot
    game=next;
  }
  assert.equal(new Set(times).size,4);
  assert.ok(times.every((value,i)=>i===0||value>times[i-1]));
  assert.deepEqual(game.pending,[HUMAN_ID]);
  const chosen=playHuman(game,'pick','1',game,setup.deadline-1,last);
  assert.equal(chosen.phase,'turn');
  assert.equal(chosen.deadline,setup.deadline-1+settings.seconds*1000);
  assert.equal(botView(chosen,setup.deadline-1).botThinking,null); // human's turn
});

test('19 bots use a compact staggered window, catch up only due actions, and permit concurrent human input',()=>{
  const setup=startBotRound(createBotMatch('Alice',0,{botCount:19}),{...settings,count:40,boardOrder:'ordered'},0,first);
  const schedule=setup.botSchedule.actions;
  assert.equal(schedule.length,19);
  assert.equal(new Set(schedule.map(a=>a.at)).size,19);
  assert.ok(schedule.every(a=>a.at>=1200&&a.at<=3300&&a.at<setup.deadline));
  const firstEvent=nextBotEvent(setup);
  const at=schedule[5].at;
  const caught=runBotEvent(setup,firstEvent,at,last);
  assert.equal(caught.pending.length,14); // 13 bots + human
  assert.equal(caught.deadline,setup.deadline);
  assert.equal(nextBotEvent(caught).at,schedule[6].at);
  assert.equal(botView(caught,at).botThinking,'Bots picking · 6/19 ready');
  const human=playHuman(setup,'pick','2',setup,at,last);
  assert.equal(human.pending.length,13);
  assert.equal(human.players[0].secret,'2');
  assert.equal(nextBotEvent(human).at,schedule[6].at);
  assert.equal(botView(human,at).botSchedule,undefined); // no private schedule or opponent symbols exposed
  const late=runBotEvent(human,nextBotEvent(human),setup.deadline+500,last);
  assert.equal(late.phase,'turn');
  assert.equal(late.pending.length,0);
  assert.equal(late.players[0].secret,'2');
  assert.equal(late.deadline,setup.deadline+500+settings.seconds*1000);
  const lateHuman=playHuman(setup,'pick','2',setup,setup.deadline,last);
  assert.equal(lateHuman.phase,'turn');
  assert.equal(lateHuman.players[0].secret,'40'); // original timeout behavior wins
});

test('replacement picks also think individually; all share fixed deadline and only completed picks unlock turns',()=>{
  const setup=startBotRound(createBotMatch('Alice',0,{botCount:4}),{...settings,count:10,boardOrder:'ordered'},0,last);
  const picked=humanPick(setup,'10');
  const cutAt=picked.deadline-picked.settings.seconds*1000+1;
  let repick=humanCut(picked,'10',cutAt);
  assert.equal(repick.phase,'repicking');
  assert.equal(repick.pending.length,4);
  assert.equal(repick.players[0].status,'out');
  assert.equal(botView(repick,cutAt).botThinking,'Bots picking · 0/4 ready');
  const deadline=repick.deadline, times=[];
  while(repick.phase==='repicking') {
    const event=nextBotEvent(repick);
    assert.equal(event.kind,'bot-pick');
    assert.ok(event.at>=cutAt+1500&&event.at<=cutAt+3000);
    times.push(event.at);
    assert.equal(runBotEvent(repick,event,event.at-1,last),repick);
    repick=runBotEvent(repick,event,event.at,last);
    if(repick.phase==='repicking') assert.equal(repick.deadline,deadline);
  }
  assert.equal(times.length,4);
  assert.equal(new Set(times).size,4);
  assert.equal(repick.phase,'turn');
  assert.equal(repick.deadline,times.at(-1)+settings.seconds*1000);
  assert.equal(repick.pending.length,0);
  assert.ok(repick.players.slice(1).every(p=>p.secret!==null));
});

test('bot cuts vary within the human-like range, while large games remain bounded',()=>{
  const smallStart=start(first);
  const quick=humanPick(smallStart,'1',1,first);
  const late=humanPick(smallStart,'1',1,last);
  const quickDue=nextBotEvent(quick), lateDue=nextBotEvent(late);
  assert.equal(quickDue.kind,'bot-cut');
  assert.equal(lateDue.kind,'bot-cut');
  assert.equal(quickDue.at-(quick.deadline-quick.settings.seconds*1000),1500);
  assert.equal(lateDue.at-(late.deadline-late.settings.seconds*1000),3000);
  const large=startBotRound(createBotMatch('Alice',0,{botCount:19}),{...settings,count:40},0,first);
  const turn=humanPick(large,large.board[0].value,1,last);
  assert.equal(turn.turnId!==HUMAN_ID,true);
  const due=nextBotEvent(turn);
  const delay=due.at-(turn.deadline-turn.settings.seconds*1000);
  assert.ok(delay>=800&&delay<=1500);
  assert.ok(due.at<turn.deadline);
});

test('abandoned-match callbacks cannot fire on a new match with identical timers and phase IDs',()=>{
  const old=start(first), fresh=start(first);
  const oldEvent=nextBotEvent(old), newEvent=nextBotEvent(fresh);
  assert.equal(oldEvent.at,newEvent.at);
  assert.equal(oldEvent.phaseId,newEvent.phaseId);
  assert.notEqual(oldEvent.matchId,newEvent.matchId);
  assert.equal(runBotEvent(fresh,oldEvent,newEvent.at,last),fresh);
});
