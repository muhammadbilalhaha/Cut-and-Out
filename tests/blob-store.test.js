import test from 'node:test';
import assert from 'node:assert/strict';
import { BlobError, BlobPreconditionFailedError } from '@vercel/blob';
import { createBlobStore } from '../src/server/storage/blob-store.js';

function response(state, etag) {
  return {statusCode:200, stream:new Response(JSON.stringify(state)).body, blob:{etag}};
}

test('each Blob read bypasses CDN and Next.js request memoization', async () => {
  let revision=0; const signals=[];
  const store=createBlobStore({get:async (_,options)=>{
    assert.equal(options.useCache,false);
    assert.equal(options.headers['Accept-Encoding'],'identity');
    signals.push(options.abortSignal);
    return response({revision:++revision},`etag-${revision}`);
  }});
  assert.equal((await store.get('ABC123')).state.revision,1);
  assert.equal((await store.get('ABC123')).state.revision,2);
  assert.notEqual(signals[0],signals[1]);
});

test('retry uses authoritative ETag without pairing a body with a changed version', async () => {
  let reads=0, heads=0;
  const store=createBlobStore({
    head:async()=>({etag: ['v1','v2','v2','v2'][heads++]}),
    get:async()=>response({revision:++reads},'different-http-etag'),
    put:async (_,body,options)=>{
      assert.equal(JSON.parse(body).revision,2);
      assert.equal(options.ifMatch,'v2');
      assert.equal(options.allowOverwrite,true);
    }
  });
  const record=await store.get('ABC123',{verifyMetadata:true});
  assert.deepEqual(record,{state:{revision:2},etag:'v2'});
  assert.equal(await store.put('ABC123',record.state,record.etag),true);
});

test('only actual precondition failure triggers conditional-write retry', async () => {
  const sdk={put:async()=>{throw new BlobPreconditionFailedError();}};
  const store=createBlobStore(sdk);
  assert.equal(await store.put('ABC123',{},'v1'),false);
  sdk.put=async()=>{throw new BlobError('overwrite not permitted');};
  await assert.rejects(store.put('ABC123',{},'v1'), /overwrite not permitted/);
  await assert.rejects(store.put('ABC123',{},''), /no ETag/);
});

test('sequential secret saves recover when response ETag differs from write ETag', async () => {
  let state={revision:2, picks:[]}, version=2;
  const store=createBlobStore({
    get:async()=>response(state,`http-${version}`),
    head:async()=>({etag:`write-${version}`}),
    put:async(_,body,{ifMatch})=>{
      if(ifMatch!==`write-${version}`) throw new BlobPreconditionFailedError();
      state=JSON.parse(body); version++;
    }
  });
  for(const choice of ['1','2']){
    let record=await store.get('ABC123');
    let next={revision:record.state.revision+1,picks:[...record.state.picks,choice]};
    assert.equal(await store.put('ABC123',next,record.etag),false);
    record=await store.get('ABC123',{verifyMetadata:true});
    next={revision:record.state.revision+1,picks:[...record.state.picks,choice]};
    assert.equal(await store.put('ABC123',next,record.etag),true);
  }
  assert.deepEqual(state,{revision:4,picks:['1','2']});
});
