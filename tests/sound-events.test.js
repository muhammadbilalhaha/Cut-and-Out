import test from 'node:test';
import assert from 'node:assert/strict';
import { gameSound } from '../src/shared/sound/events.js';
const base={code:'A',round:1,phase:'turn',self:{id:'a'},players:[{id:'a',status:'active'},{id:'b',status:'active'}],lastCut:null};
test('no audio repeats on initial load or a refreshed unchanged view',()=>{
  assert.equal(gameSound(null,base),null);assert.equal(gameSound(base,{...base}),null);
});
test('safe new cut makes one effect; stale views and new rounds do not',()=>{
  const cut={...base,lastCut:{value:'1',playerId:'a'}};
  assert.equal(gameSound(base,cut),'cut');assert.equal(gameSound(cut,cut),null);
  assert.equal(gameSound(cut,{...cut,round:2}),null);
});
test('elimination takes priority over the cut and victory takes priority at result',()=>{
  const out={...base,players:[base.players[0],{id:'b',status:'out'}],lastCut:{value:'2',playerId:'b'}};
  assert.equal(gameSound(base,out),'elimination');
  assert.equal(gameSound(base,{...out,phase:'result',winnerId:'a'}),'victory');
  assert.equal(gameSound(base,{...out,phase:'result',winnerId:'b'}),'elimination');
});
test('appearance of a new room or match is silent',()=>{
  assert.equal(gameSound(base,{...base,code:'B',phase:'result',winnerId:'a'}),null);
  assert.equal(gameSound({...base,matchId:'x'},{...base,matchId:'y',phase:'result',winnerId:'a'}),null);
});

test('a new nonfatal lastHit has its own cue and is not replayed on polls',()=>{
  const after={...base,lastHit:{id:1,playerId:'b',playerName:'B',remainingLives:1,maxLives:2,eliminated:false},lastCut:{value:'3',playerId:'a'}};
  assert.equal(gameSound(base,after),'life-loss');
  assert.equal(gameSound(after,{...after,lastHit:{...after.lastHit}}),null);
  const later={...after,lastCut:{value:'4',playerId:'b'}};
  assert.equal(gameSound(after,later),'cut');
});
test('a new fatal lastHit plays knockout even if the player status was not yet updated',()=>{
  const hit={...base,lastHit:{id:2,playerId:'b',playerName:'B',remainingLives:0,maxLives:2,eliminated:true}};
  assert.equal(gameSound(base,hit),'elimination');
  assert.equal(gameSound(hit,hit),null);
  assert.equal(gameSound(base,{...hit,phase:'result',winnerId:'a'}),'victory');
  assert.equal(gameSound(base,{...hit,phase:'result',winnerId:'b'}),'elimination');
});
test('stale revisions and stale phases do not produce duplicate sound',()=>{
  assert.equal(gameSound({...base,revision:3},{...base,revision:2,lastCut:{value:'4',playerId:'b'}}),null);
  assert.equal(gameSound({...base,phaseId:7},{...base,phaseId:6,lastCut:{value:'4',playerId:'b'}}),null);
});
test('older snapshots remain supported; nonparticipants leaving do not make an elimination cue',()=>{
  const watch={...base,players:[...base.players,{id:'c',status:'spectator'}]};
  assert.equal(gameSound(watch,{...watch,players:[...base.players,{id:'c',status:'left'}]}),null);
  assert.equal(gameSound(base,{...base,players:[base.players[0],{id:'b',status:'left'}]}),'elimination');
});
