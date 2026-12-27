import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBotMatch, startBotRound, resetBotRound, botView, chooseBotCut, nextBotEvent, runBotEvent, playHuman, HUMAN_ID, BOT_ID } from '../src/features/bot/engine/match.js';
import { survivalLevel, readSurvivalBest, saveSurvivalBest, SURVIVAL_BEST_KEY } from '../src/features/bot/engine/survival.js';
import { random } from '../src/features/game/engine/random.js';

const settings = { mode:'numbers', count:4, seconds:10, pickSeconds:10 };
const first = () => 0;
const last = n => n - 1;
const start = rng => startBotRound(createBotMatch('Muhammad Bilal',0),settings,0,rng);
const humanPick = (state,secret) => playHuman(state,'pick',secret,state,1,last);
const humanCut = (state,value,now=2) => playHuman(state,'cut',value,state,now,last);

test('local mode independently locks bot, hides its secret, then enters turn immediately after human picks',() => {
  const game = start(last);
  assert.equal(game.players[1].secret,'4');
  assert.deepEqual(game.pending,[HUMAN_ID]);
  const view = botView(game,0);
  assert.equal(view.players[1].secret,undefined);
  assert.equal(view.reveal,null);
  const picked = humanPick(game,'4'); // duplicates allowed
  assert.equal(picked.phase,'turn');
  assert.equal(picked.deadline,10001);
  assert.deepEqual(picked.pending,[]);
  assert.equal(picked.players[0].secret,'4');
  assert.equal(picked.players[1].secret,'4');
  assert.equal(game.players[0].secret,null); // no mutation of prior state
});

test('bot decisions are made from board and own secret, never the player secret',() => {
  const values = ['1','2','3','4'];
  for (let i=0;i<3;i++) assert.notEqual(chooseBotCut(values,'2',()=>i),'2');
  assert.equal(chooseBotCut(['2'],'2',first),'2');
  const setup = start(first); // seeded bot-first order
  const a = humanPick(setup,'1');
  const b = humanPick(setup,'3');
  assert.equal(a.turnId,BOT_ID);
  const event = nextBotEvent(a);
  const afterA=runBotEvent(a,event,event.at,first);
  const afterB=runBotEvent(b,event,event.at,first);
  assert.equal(afterA.lastCut.value,afterB.lastCut.value);
});

test('own cut and duplicate secret use original OUT rule, reveal secrets only after round, rematch keeps score',() => {
  const setup = start(last); // human-first
  const picked = humanPick(setup,'4');
  assert.equal(picked.turnId,HUMAN_ID);
  const result = humanCut(picked,'4');
  assert.equal(result.winnerId,BOT_ID);
  assert.equal(result.phase,'result');
  assert.equal(result.players[1].wins,1);
  assert.deepEqual(botView(result,2).reveal.map(p=>p.symbol),['4','4']);
  const rematch = startBotRound(result,{...settings,mode:'mixed'},100,last);
  assert.equal(rematch.round,2);
  assert.equal(rematch.players[1].wins,1);
  assert.equal(rematch.phase,'picking');
  assert.equal(botView(rematch,100).reveal,null);
  assert.equal(rematch.board.map(t=>t.value).join(','),'1,A,2,B');
});

test('pick timeout, stale event rejection and turn timeout work locally',() => {
  const setup=start(last);
  const event=nextBotEvent(setup);
  assert.equal(runBotEvent(setup,event,9999,last),setup);
  const picked=runBotEvent(setup,event,10000,last);
  assert.equal(picked.phase,'turn');
  assert.equal(picked.players[0].secret,'4');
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
  const game=startBotRound(createBotMatch('Computer 1',0,{botCount:19}),{...settings,count:40,boardOrder:'ordered'},0,last);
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
  const rematch=startBotRound(lost,{...lost.settings,boardOrder:'ordered'},10,last);
  game=playHuman(rematch,'pick','2',rematch,11,last);
  const reset=resetBotRound(game,12,last);
  assert.equal(reset.matchId,game.matchId);
  assert.equal(reset.round,game.round);
  assert.ok(reset.phaseId>game.phaseId);
  assert.equal(reset.players[1].wins,1);
  assert.equal(reset.phase,'picking');
  assert.equal(reset.players[0].secret,null);
  assert.deepEqual(reset.settings,game.settings);
  assert.equal(playHuman(reset,'cut','1',game,13,last),reset);
  assert.throws(()=>resetBotRound(lost,12,last),/active normal round/);
});

test('survival starts at level 1 and advances only after a win; loss requires new run',()=>{
  const setup=startBotRound(createBotMatch('Alice',0,{mode:'survival'}),{mode:'numbers',boardOrder:'ordered'},0,first);
  assert.deepEqual(setup.survival,{level:1,streak:0});
  assert.equal(setup.playerLimit,2);
  assert.equal(setup.settings.count,20);
  assert.equal(setup.settings.seconds,25);
  assert.equal(setup.players[1].secret,'1');
  const picked=playHuman(setup,'pick','2',setup,1,first);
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
  const humanTurn=playHuman(level2,'pick','20',level2,due.at+2,last);
  // Every player picked 20; human cuts that shared secret and becomes OUT.
  let finished=playHuman(humanTurn,'cut','20',humanTurn,due.at+3,last);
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
