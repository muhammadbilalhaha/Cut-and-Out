import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoom,joinRoom,getRoom,roomAction } from '../src/server/room/service.js';
import { memoryStore } from '../src/server/storage/memory-store.js';

async function setup() {
  const a=await createRoom('Bilal');
  const code=a.room.code;
  const b=await joinRoom(code,'Ali');
  const start=await roomAction(code,a.token,{kind:'start',round:0,phaseId:0,settings:{mode:'numbers',count:10,seconds:20,pickSeconds:20}});
  await Promise.all([roomAction(code,a.token,{kind:'pick',round:1,phaseId:start.phaseId,value:'1'}),roomAction(code,b.token,{kind:'pick',round:1,phaseId:start.phaseId,value:'2'})]);
  return { a,b,code };
}
test('rooms isolate secrets and authenticate players',async()=>{
  const {a,b,code}=await setup();
  const va=await getRoom(code,a.token),vb=await getRoom(code,b.token);
  assert.equal(va.self.secret,'1');assert.equal(vb.self.secret,'2');
  assert.ok(va.players.every(p=>!('secret' in p)&&!('tokenHash' in p)));
  assert.ok(vb.players.every(p=>!('secret' in p)&&!('tokenHash' in p)));
  await assert.rejects(getRoom(code,'wrong'),/Invalid room session/);
  const outsider=await createRoom('Other');
  await assert.rejects(getRoom(code,outsider.token),/Invalid room session/);
});
test('late join spectator cannot act; reconnect same identity',async()=>{
  const {a,code}=await setup();
  const c=await joinRoom(code,'Rizwan');assert.equal(c.room.self.status,'spectator');
  const existing=await getRoom(code,a.token);assert.equal(existing.self.id,a.room.self.id);
  assert.equal(c.room.self.secret,null);
  await assert.rejects(roomAction(code,c.token,{kind:'cut',round:1,phaseId:existing.phaseId,value:'3'}),/not your turn/);
});
test('duplicate click racing uses compare-and-set; no double cut',async()=>{
  const {a,b,code}=await setup();
  const view=await getRoom(code,a.token);
  const token=view.turnId===a.room.self.id?a.token:b.token;
  const action={kind:'cut',round:1,phaseId:view.phaseId,value:'7'};
  await Promise.all([roomAction(code,token,action),roomAction(code,token,{...action,value:'8'})]);
  const state=(await memoryStore.get(code)).state;
  assert.equal(state.board.filter(t=>t.cut).length,1);
});
test('winner increments once and next round preserves room score',async()=>{
  const {a,b,code}=await setup();
  const view=await getRoom(code,a.token);
  const isA=view.turnId===a.room.self.id;
  const token=isA?a.token:b.token;
  const action={kind:'cut',round:1,phaseId:view.phaseId,value:isA?'2':'1'};
  await Promise.all([roomAction(code,token,action),roomAction(code,token,action)]);
  const result=await getRoom(code,a.token);
  assert.equal(result.phase,'result');
  assert.equal(result.players.reduce((n,p)=>n+p.wins,0),1);
  const next=await roomAction(code,a.token,{kind:'start',round:1,phaseId:result.phaseId,settings:{mode:'letters',count:12,seconds:30,pickSeconds:30}});
  assert.equal(next.phase,'picking');assert.equal(next.round,2);
  assert.equal(next.board.length,12);assert.ok(next.board.every(t=>!t.cut));
  assert.equal(next.players.reduce((n,p)=>n+p.wins,0),1);
});
test('duplicate names rejected and room close deletes state',async()=>{
  const a=await createRoom('Bilal'); const code=a.room.code;
  await assert.rejects(joinRoom(code,'bilal'),/already taken/);
  await roomAction(code,a.token,{kind:'close',round:0});
  assert.equal(await memoryStore.get(code),null);
  await assert.rejects(getRoom(code,a.token),/closed|not found/);
});
test('non-host cannot start or close a room',async()=>{
  const a=await createRoom('Bilal');const code=a.room.code;
  const b=await joinRoom(code,'Ali');
  await assert.rejects(roomAction(code,b.token,{kind:'start',round:0,settings:{mode:'numbers',count:10,seconds:20}}),/Only the host/);
  await assert.rejects(roomAction(code,b.token,{kind:'close',round:0}),/Only the host/);
  assert.equal((await getRoom(code,a.token)).phase,'lobby');
});
test('stale round or phase cannot modify board',async()=>{
  const {a,b,code}=await setup();
  const view=await getRoom(code,a.token);
  const token=view.turnId===a.room.self.id?a.token:b.token;
  await roomAction(code,token,{kind:'cut',round:0,phaseId:0,value:'7'});
  assert.equal((await memoryStore.get(code)).state.board.filter(t=>t.cut).length,0);
});
test('all last held secrets are revealed only after round finish and reset on next round',async()=>{
  const {a,b,code}=await setup();
  const view=await getRoom(code,a.token);
  const other=await getRoom(code,b.token);
  assert.equal(view.reveal,null);assert.equal(other.reveal,null);
  assert.ok(view.players.every(p=>!('lastSecret' in p)));
  const isA=view.turnId===a.room.self.id;
  const result=await roomAction(code,isA?a.token:b.token,{kind:'cut',round:1,phaseId:view.phaseId,value:isA?'2':'1'});
  assert.equal(result.phase,'result');
  const revealed=Object.fromEntries(result.reveal.map(p=>[p.name,p.symbol]));
  assert.deepEqual(revealed,{Bilal:'1',Ali:'2'});
  const after=await roomAction(code,a.token,{kind:'start',round:1,phaseId:result.phaseId,settings:{mode:'letters',count:12,seconds:30,pickSeconds:30}});
  assert.equal(after.reveal,null);
  assert.ok((await memoryStore.get(code)).state.players.every(p=>p.lastSecret===null));
});
test('round story is revealed at result only and cleared by the next round',async()=>{
  const {a,b,code}=await setup();
  const view=await getRoom(code,a.token);
  const isA=view.turnId===a.room.self.id;
  const safe=await roomAction(code,isA?a.token:b.token,{kind:'cut',round:1,phaseId:view.phaseId,value:'7'});
  assert.equal(safe.story,null);
  const winner=await roomAction(code,isA?b.token:a.token,{kind:'cut',round:1,phaseId:safe.phaseId,value:isA?'1':'2'});
  assert.equal(winner.phase,'result');assert.deepEqual(winner.story.map(e=>e.kind),['safe','hit']);
  const next=await roomAction(code,a.token,{kind:'start',round:1,settings:{mode:'letters',count:12,seconds:30,pickSeconds:30}});
  assert.equal(next.story,null);
  assert.deepEqual((await memoryStore.get(code)).state.story,[]);
});
