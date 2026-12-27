import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBotMatch, startBotRound, botView, chooseBotCut, nextBotEvent, runBotEvent, playHuman, HUMAN_ID, BOT_ID } from '../src/features/bot/engine/match.js';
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
