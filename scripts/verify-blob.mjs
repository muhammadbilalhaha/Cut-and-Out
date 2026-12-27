import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { get, put, del, BlobPreconditionFailedError } from '@vercel/blob';
if (existsSync('.env.local') && typeof process.loadEnvFile === 'function') process.loadEnvFile('.env.local');
if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error('Set BLOB_READ_WRITE_TOKEN in .env.local using your PRIVATE Vercel Blob store. Use a Hobby project.');
  process.exit(1);
}
const path = `cut-out/verification/${randomUUID()}.json`;
const options = { access: 'private', addRandomSuffix: false, contentType: 'application/json', ttlDays: 1 };
try {
  await put(path, JSON.stringify({revision:1}), {...options,allowOverwrite:false});
  const first = await get(path,{access:'private',useCache:false});
  if (first?.statusCode !== 200) throw new Error('Private blob could not be read.');
  await first.stream.cancel();
  const results = await Promise.allSettled([2,3].map(revision =>
    put(path,JSON.stringify({revision}),{...options,allowOverwrite:true,ifMatch:first.blob.etag})
  ));
  const success=results.filter(x=>x.status==='fulfilled');
  const failure=results.filter(x=>x.status==='rejected');
  if (success.length!==1 || failure.length!==1 || !(failure[0].reason instanceof BlobPreconditionFailedError)) {
    throw new Error('Compare-and-set did not reject the concurrent update.');
  }
  const latest=await get(path,{access:'private',useCache:false});
  const value=await new Response(latest.stream).json();
  if (![2,3].includes(value.revision)) throw new Error('Unexpected revision.');
  console.log('PASS: private read and concurrent conditional update. Cleaning up verification file.');
} finally {
  await del(path);
}
