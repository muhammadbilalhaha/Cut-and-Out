import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HISTORY_KEY, HISTORY_LIMIT, makeHistoryRecord, loadHistory,
  recordHistory, clearHistory, summarizeHistory, browserHistoryStorage,
} from '../src/features/history/engine/history.js';

class MemoryStorage {
  records = new Map();
  writes = 0;
  getItem(key) { return this.records.get(key) ?? null; }
  setItem(key, value) { this.writes++; this.records.set(key, value); }
  removeItem(key) { this.records.delete(key); }
}

const now = 1_800_000_000_000;
const view = (overrides = {}) => ({
  code: 'PRIVATE', phase: 'result', round: 1, winnerId: 'user-id',
  self: { id: 'user-id', name: 'Bilal', secret: 'MYSECRET', token: 'HIDDEN-TOKEN' },
  order: ['user-id', 'opponent-id'], players: [
    {id:'user-id',name:'Bilal',secret:'SECRET'}, {id:'opponent-id',name:'Bob'},
  ],
  reveal: [{id:'user-id',name:'Bilal',symbol:'CONFIDENTIAL'}, {id:'opponent-id',name:'Bob',symbol:'ALSO-SECRET'}],
  board:[{value:'TOPSECRET'}], token:'AUTH_TOKEN', ...overrides,
});

test('history stores only a safe, explicit summary of a completed result', () => {
  const entry = makeHistoryRecord(view(), {}, now);
  assert.deepEqual(entry, {
    id:'online:user-id:1', mode:'online', outcome:'win', date:now, round:1,
    player:'Bilal', opponents:['Bob'], winner:'Bilal',
  });
  const raw = JSON.stringify(entry);
  for (const forbidden of ['PRIVATE', 'SECRET', 'CONFIDENTIAL', 'AUTH_TOKEN', 'HIDDEN-TOKEN', 'board', 'reveal']) {
    assert.equal(raw.includes(forbidden), false);
  }
  assert.equal(makeHistoryRecord(view({phase:'picking'})), null);
  assert.equal(makeHistoryRecord(view({round:0})), null);
  assert.equal(makeHistoryRecord(null), null);
});

test('history captures loss, draw, and spectator without inflating played totals', () => {
  const loss = makeHistoryRecord(view({winnerId:'opponent-id'}), {}, now);
  const draw = makeHistoryRecord(view({winnerId:null}), {}, now);
  const watched = makeHistoryRecord(view({self:{id:'spectator', name:'Watcher'}, winnerId:'opponent-id'}), {}, now);
  assert.equal(loss.outcome, 'loss');
  assert.equal(loss.winner, 'Bob');
  assert.equal(draw.outcome, 'draw');
  assert.equal(watched.outcome, 'spectated');
  assert.deepEqual(watched.opponents, ['Bilal','Bob']);
  assert.deepEqual(summarizeHistory([loss,draw,watched]), { played:2,wins:0,losses:1,draws:1,spectated:1 });
});

test('players who left are recognized by the round reveal and tournament final results have champions', () => {
  const entry = makeHistoryRecord(view({
    winnerId:'opponent-id',
    players:[{id:'user-id',name:'Bilal'}],
    tournament:{totalRounds:3,complete:true,scores:[{id:'opponent-id',name:'Bob'},{id:'user-id',name:'Bilal'}],championIds:['opponent-id','user-id']},
    round:3,
  }), {}, now);
  assert.equal(entry.mode,'tournament');
  assert.equal(entry.totalRounds,3);
  assert.deepEqual(entry.champions,['Bob','Bilal']);
  assert.equal(entry.winner,'Bob');
  assert.equal(entry.seriesComplete,true);
});

test('local Bot/Survival result keys distinguish matches and rounds', () => {
  assert.equal(makeHistoryRecord(view(),{mode:'bot'},now), null);
  const first = makeHistoryRecord(view(),{mode:'bot',matchId:'unique-one'},now);
  const second = makeHistoryRecord(view({round:2}),{mode:'bot',matchId:'unique-one'},now);
  const fresh = makeHistoryRecord(view(),{mode:'bot',matchId:'unique-two'},now);
  const survival = makeHistoryRecord(view(),{mode:'survival',matchId:'challenge',level:7},now);
  assert.equal(new Set([first.id,second.id,fresh.id,survival.id]).size,4);
  assert.equal(survival.level,7);
});

test('storage deduplicates repeated polls/remounts, preserves most recent rounds and caps size', () => {
  const storage = new MemoryStorage();
  const initial = makeHistoryRecord(view(),{},now);
  assert.equal(recordHistory(storage,initial),true);
  assert.equal(recordHistory(storage,{...initial,date:now+100}),false);
  assert.equal(storage.writes,1);
  assert.equal(loadHistory(storage)[0].date,now);
  for(let round=2;round<=HISTORY_LIMIT+3;round++) {
    assert.equal(recordHistory(storage,makeHistoryRecord(view({round}),{},now+round)),true);
  }
  const entries = loadHistory(storage);
  assert.equal(entries.length,HISTORY_LIMIT);
  assert.equal(entries[0].round,HISTORY_LIMIT+3);
  assert.equal(entries.at(-1).round,4);
});

test('invalid/corrupted local data is safely ignored and untrusted extra fields removed', () => {
  const storage = new MemoryStorage();
  storage.setItem(HISTORY_KEY,'not JSON');
  assert.deepEqual(loadHistory(storage),[]);
  storage.setItem(HISTORY_KEY,'{"foo":"bar"}');
  assert.deepEqual(loadHistory(storage),[]);
  const valid = makeHistoryRecord(view(),{},now);
  storage.setItem(HISTORY_KEY, JSON.stringify([null, {id:'bad'}, {...valid, secret:'never'}, valid]));
  assert.deepEqual(loadHistory(storage),[valid]);
  assert.equal(recordHistory(storage,makeHistoryRecord(view({round:2}),{},now)),true);
  assert.equal(storage.getItem(HISTORY_KEY).includes('never'),false);
});

test('clear removes history only and browser storage failures do not break a match', () => {
  const storage = new MemoryStorage();
  const result = makeHistoryRecord(view(),{},now);
  recordHistory(storage,result);
  storage.setItem('unrelated','safe');
  assert.equal(clearHistory(storage),true);
  assert.equal(storage.getItem('unrelated'),'safe');
  assert.deepEqual(loadHistory(storage),[]);
  const blocked = { getItem(){throw Error('denied');},setItem(){throw Error('denied');},removeItem(){throw Error('denied');} };
  assert.deepEqual(loadHistory(blocked),[]);
  assert.equal(recordHistory(blocked,result),false);
  assert.equal(clearHistory(blocked),false);
  assert.equal(recordHistory(null,result),false);
  assert.equal(browserHistoryStorage(),null);
});
