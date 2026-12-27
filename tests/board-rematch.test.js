import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSettings } from '../src/features/game/engine/config.js';
import { addSymbols, refillFor, uncut } from '../src/features/game/engine/board.js';
import { createRoom, joinRoom, getRoom, roomAction } from '../src/server/room/service.js';
import { rematchAvailability } from '../src/features/room/utils/rematch.js';

const settings = { mode:'numbers', count:4, seconds:20,pickSeconds:25,boardOrder:'ordered', lives:1 };
const vals = state => state.board.map(tile=>tile.value);
const zero = ()=>0;

test('board order defaults to the original random shuffle and rejects unsupported order',()=>{
  const {boardOrder,...legacy}=settings;
  assert.equal(validateSettings(legacy,2).boardOrder,'random');
  assert.equal(validateSettings(settings,2).boardOrder,'ordered');
  assert.throws(()=>validateSettings({...settings,boardOrder:'bad'},2),/Choose random or ordered/);
  for (const order of ['random',undefined]) {
    const state={settings:{mode:'numbers',boardOrder:order},nextSymbol:0,board:[]};
    addSymbols(state,4,zero);
    assert.deepEqual(vals(state),['2','3','4','1']);
  }
});

test('ordered numbers, letters and mixed follow their natural sequence; refill appends without moving old tile identities',()=>{
  for(const [mode,initial,extra] of [
    ['numbers',['1','2','3','4'],['5','6','7']],
    ['letters',['A','B','C','D'],['E','F','G']],
    ['mixed',['1','A','2','B'],['3','C','4']],
  ]) {
    const state={settings:{mode,boardOrder:'ordered'},nextSymbol:0,board:[],story:[]};
    const mustNotShuffle=()=>{throw new Error('ordered symbols should not consume shuffle RNG')};
    addSymbols(state,4,mustNotShuffle);
    assert.deepEqual(vals(state),initial);
    const old=[...state.board];
    for(const tile of old.slice(0,3)) tile.cut=true;
    refillFor(state,2,mustNotShuffle);
    assert.deepEqual(vals(state),[...initial,...extra]);
    assert.ok(state.board.slice(0,4).every((tile,i)=>tile===old[i]));
    assert.deepEqual(uncut(state).map(tile=>tile.value),[initial[3],...extra]);
    assert.equal(new Set(vals(state)).size,7);
  }
  const alphabet={settings:{mode:'letters',boardOrder:'ordered'},nextSymbol:24,board:[]};
  addSymbols(alphabet,4,zero);
  assert.deepEqual(vals(alphabet),['Y','Z','AA','AB']);
});

test('random refill also never reorders old tiles, restores enough uncut symbols, and legacy snapshots remain compatible',()=>{
  const state={settings:{mode:'numbers'},nextSymbol:0,board:[],story:[]};
  addSymbols(state,4,zero);
  const old=[...state.board];
  for(const tile of old.slice(0,3)) tile.cut=true;
  refillFor(state,2,zero);
  assert.deepEqual(vals(state),['2','3','4','1','6','7','5']);
  assert.ok(state.board.slice(0,4).every((tile,i)=>tile===old[i]));
  assert.equal(new Set(vals(state)).size,7);
  assert.equal(uncut(state).length,4);
});

async function roomSetup(tournamentRounds) {
  const host=await createRoom('Bilal',tournamentRounds?2:3,tournamentRounds);
  const code=host.room.code;
  const guest=await joinRoom(code,'Ali');
  return {host,guest,code};
}
async function finishRound(series,start) {
  const {host,guest,code}=series;
  for(const [p,value] of [[host,'1'],[guest,'2']]) await roomAction(code,p.token,{kind:'pick',round:start.round,phaseId:start.phaseId,value});
  const view=await getRoom(code,host.token);
  const isHost=view.turnId===host.room.self.id;
  return roomAction(code,isHost?host.token:guest.token,{kind:'cut',round:view.round,phaseId:view.phaseId,value:isHost?'2':'1'});
}
const rematchAction=room=>({kind:'rematch',round:room.round,phaseId:room.phaseId,settings:{mode:'letters',count:40,seconds:90,pickSeconds:80,boardOrder:'random'}});

test('quick rematch is host-only and validates latest result phase; it preserves server settings exactly and clears prior state',async()=>{
  const series=await roomSetup(), {host,guest,code}=series;
  const initial=await getRoom(code,host.token);
  await assert.rejects(roomAction(code,host.token,rematchAction(initial)),/only after/);
  const start=await roomAction(code,host.token,{kind:'start',round:0,settings});
  assert.deepEqual(vals(start),['1','2','3','4']);
  const result=await finishRound(series,start);
  assert.equal(result.phase,'result');
  assert.equal(rematchAvailability(result).available,true);
  await assert.rejects(roomAction(code,guest.token,rematchAction(result)),/Only the host/);
  await assert.rejects(roomAction(code,host.token,{...rematchAction(result),phaseId:0}),/only after/);
  const action=rematchAction(result);
  const raced=await Promise.allSettled([roomAction(code,host.token,action),roomAction(code,host.token,action)]);
  assert.equal(raced.filter(x=>x.status==='fulfilled').length,1);
  const next=await getRoom(code,host.token);
  assert.equal(next.round,2);
  assert.equal(next.phase,'picking');
  assert.deepEqual(next.settings,settings);
  assert.deepEqual(vals(next),['1','2','3','4']);
  assert.equal(next.reveal,null);
  assert.ok(next.board.every(tile=>!tile.cut));
  assert.equal(next.players.reduce((sum,p)=>sum+p.wins,0),1);
});

test('quick rematch requires previous settings to fit current connected player count',async()=>{
  const series=await roomSetup(), {host,code}=series;
  const result=await finishRound(series,await roomAction(code,host.token,{kind:'start',round:0,settings}));
  await joinRoom(code,'New player');
  const after=await getRoom(code,host.token);
  assert.equal(rematchAvailability(after).available,false);
  assert.match(rematchAvailability(after).reason,/too small/);
  await assert.rejects(roomAction(code,host.token,rematchAction(result)),/Choose between 6 and 100/);
});

test('tournament rematch remains fixed, ignores late spectators, and is blocked at series completion',async()=>{
  const series=await roomSetup(2), {host,code}=series;
  const result=await finishRound(series,await roomAction(code,host.token,{kind:'start',round:0,settings}));
  await joinRoom(code,'Late spectator');
  const after=await getRoom(code,host.token);
  assert.equal(rematchAvailability(after).available,true);
  const next=await roomAction(code,host.token,rematchAction(after));
  assert.deepEqual(next.settings,settings);
  assert.equal(next.tournament.currentRound,2);
  const final=await finishRound(series,next);
  assert.equal(final.tournament.complete,true);
  assert.equal(rematchAvailability(final).available,false);
  await assert.rejects(roomAction(code,host.token,rematchAction(final)),/tournament has ended/);
});
