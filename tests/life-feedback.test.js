import test from 'node:test';
import assert from 'node:assert/strict';
import { lifeState, hitEventKey, hitMessage, createHitCueDeduper } from '../src/features/game/utils/lifeFeedback.js';

const room = {
  code: 'ABC123', round: 2, phase:'turn', self:{id:'me'}, players:[{id:'me',name:'Bilal'},{id:'other',name:'Muhammad Abdullah'}],
  lastHit:{id:23,playerId:'other',playerName:'Muhammad Abdullah',remainingLives:1,maxLives:2,eliminated:false},
};

test('indicators display 1 or 2 lives with backwards-compatible defaults and OUT state',()=>{
  assert.deepEqual(lifeState({status:'active'},undefined),{remaining:1,max:1});
  assert.deepEqual(lifeState({status:'active',lives:2},{lives:2}),{remaining:2,max:2});
  assert.deepEqual(lifeState({status:'active',lives:1},{lives:2}),{remaining:1,max:2});
  assert.deepEqual(lifeState({status:'out',lives:2},{lives:2}),{remaining:0,max:2});
  assert.deepEqual(lifeState({status:'left'},{lives:2}),{remaining:0,max:2});
});

test('announcements identify the actual player and life count, including final self knockout',()=>{
  assert.deepEqual(hitMessage(room), {own:false,eliminated:false,title:'Muhammad Abdullah lost a life',detail:'1 of 2 lives remaining.'});
  assert.deepEqual(hitMessage({...room,phase:'result',lastHit:{...room.lastHit,playerId:'me',remainingLives:0,eliminated:true}}),
    {own:true,eliminated:true,title:'YOU ARE OUT',detail:'You lost your last life.'});
  assert.deepEqual(hitMessage({...room,lastHit:{...room.lastHit,remainingLives:0,eliminated:true}}),
    {own:false,eliminated:true,title:'Muhammad Abdullah is OUT',detail:'Lost their last life.'});
  assert.equal(hitMessage({...room,lastHit:null}),null);
});

test('animation and vibration events deduplicate across polling, round result, and bot match boundaries',()=>{
  const newCue = createHitCueDeduper(3);
  const key = hitEventKey(room);
  assert.equal(newCue(key),true);
  assert.equal(newCue(hitEventKey({...room,phase:'result',revision:80})),false);
  assert.equal(newCue(hitEventKey({...room,round:3})),true);
  assert.equal(newCue(hitEventKey({...room,code:undefined,matchId:'local-one'})),true);
  assert.equal(newCue(hitEventKey({...room,code:undefined,matchId:'local-two'})),true);
  assert.equal(newCue(hitEventKey({...room,lastHit:null})),false);
});
