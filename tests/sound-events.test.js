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
