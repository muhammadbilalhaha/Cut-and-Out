import test from 'node:test';
import assert from 'node:assert/strict';
import { createRedisStore } from '../src/server/storage/redis-store.js';

function setup() {
  const records = new Map(), commands = [];
  const fetcher=async(url, options)=>{
    assert.equal(url, 'https://mock.upstash.io/');
    assert.equal(options.headers.Authorization,'Bearer mock-token');
    assert.equal(options.cache,'no-store');
    const args = JSON.parse(options.body); commands.push(args);
    let result;
    if(args[0]==='GET') result=records.get(args[1])??null;
    else if(args[0]==='SET') {
      assert.equal(args[3],'NX'); assert.equal(args[4],'EX');
      assert.ok(args[5]>0 && args[5]<=1800);
      if(records.has(args[1])) result=null;
      else {records.set(args[1],args[2]); result='OK';}
    } else if(args[0]==='EVAL') {
      const [, script, count, key, etag, value, ttl]=args;
      assert.equal(count,1);
      assert.match(script,/cjson\.decode\(old\)\.etag ~= ARGV\[1\]/);
      if(!records.has(key)||JSON.parse(records.get(key)).etag!==etag) result=0;
      else if(value===undefined) {
        assert.match(script,/redis.call\('DEL'/);
        records.delete(key); result=1;
      } else {
        assert.match(script,/redis.call\('SET'/); assert.ok(ttl>0 && ttl<=1800);
        records.set(key,value); result=1;
      }
    } else throw Error('unexpected command');
    return Response.json({result});
  };
  const store=createRedisStore({url:'https://mock.upstash.io',token:'mock-token',fetcher});
  return {store,records,commands,fetcher};
}
const state = (revision=1) => ({code:'ABC123',createdAt:Date.now(),revision,players:[{id:'a'}]});
test('Redis room create is conditional and reads preserve revision', async()=>{
  const {store}=setup();
  assert.equal(await store.get('ABC123'),null);
  assert.equal(await store.create('ABC123',state()),true);
  assert.equal(await store.create('ABC123',state(9)),false);
  assert.equal((await store.get('ABC123')).state.revision,1);
});
test('Redis compare-and-set rejects stale writes and deletes; room never resurrects',async()=>{
  const {store}=setup();
  await store.create('ABC123',state());
  const a=await store.get('ABC123'), b=await store.get('ABC123');
  const results=await Promise.all([store.put('ABC123',state(2),a.etag),store.put('ABC123',state(3),b.etag)]);
  assert.equal(results.filter(Boolean).length,1);
  assert.equal(await store.delete('ABC123',a.etag),false);
  const latest=await store.get('ABC123');
  assert.notEqual(latest.etag,a.etag);
  assert.equal(await store.delete('ABC123',latest.etag),true);
  assert.equal(await store.put('ABC123',state(4),latest.etag),false);
  assert.equal(await store.get('ABC123'),null);
});
test('Redis storage refuses to hide HTTP or command failures as version conflicts',async()=>{
  for(const fetcher of [async()=>Response.json({error:'quota'}),async()=>new Response('',{status:429}),async()=>{throw Error('network')}]) {
    const store=createRedisStore({url:'https://mock.upstash.io',token:'mock',fetcher});
    await assert.rejects(store.get('ABC123'),{name:'RedisStorageError'});
    await assert.rejects(store.put('ABC123',state(),'old'),{name:'RedisStorageError'});
  }
});
test('Redis TTL respects maximum room age', async()=>{
 const {store,commands}=setup(); const old=state(); old.createdAt=Date.now()-6*60*60*1000+120000;
 await store.create('ABC123',old);
 assert.ok(commands[0][5]<=120);
});

test('complete two-player round through Redis-backed room service, including sequential picks',async()=>{
 const {fetcher,records}=setup();
 const saved=globalThis.fetch; globalThis.fetch=fetcher;
 process.env.UPSTASH_REDIS_REST_URL='https://mock.upstash.io';
 process.env.UPSTASH_REDIS_REST_TOKEN='mock-token';
 try {
  const {createRoom,joinRoom,getRoom,roomAction}=await import('../src/server/room/service.js');
  const a=await createRoom('Bilal'), code=a.room.code;
  const b=await joinRoom(code,'Dot');
  const started=await roomAction(code,a.token,{kind:'start',round:0,phaseId:0,settings:{mode:'numbers',count:10,seconds:20,pickSeconds:20}});
  await roomAction(code,a.token,{kind:'pick',round:1,phaseId:started.phaseId,value:'1'});
  await roomAction(code,b.token,{kind:'pick',round:1,phaseId:started.phaseId,value:'2'});
  const view=await getRoom(code,a.token);
  assert.equal(view.self.secret,'1');
  assert.equal((await getRoom(code,b.token)).self.secret,'2');
  const isA=view.turnId===a.room.self.id;
  const safe=await roomAction(code,isA?a.token:b.token,{kind:'cut',round:1,phaseId:view.phaseId,value:'7'});
  const winner=await roomAction(code,isA?b.token:a.token,{kind:'cut',round:1,phaseId:safe.phaseId,value:isA?'1':'2'});
  assert.equal(winner.phase,'result');
  assert.equal((await getRoom(code,a.token)).phase,'result');
  await roomAction(code,a.token,{kind:'close',round:1,phaseId:winner.phaseId});
  assert.equal(records.size,0);
 } finally {
   globalThis.fetch=saved;
   delete process.env.UPSTASH_REDIS_REST_URL;
   delete process.env.UPSTASH_REDIS_REST_TOKEN;
 }
});
