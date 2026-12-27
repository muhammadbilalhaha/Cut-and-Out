import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECT_LAYERS, SOUND_KEY, setSoundEnabled, soundEnabled, playEffect, unlockSound, recoverSound } from '../src/shared/sound/audio.js';

class MockParam {
  value=0;
  events=[];
  setValueAtTime(...args){this.events.push(['set',...args]);}
  exponentialRampToValueAtTime(...args){this.events.push(['exp',...args]);}
  linearRampToValueAtTime(...args){this.events.push(['linear',...args]);}
  cancelScheduledValues(...args){this.events.push(['cancel',...args]);}
  setTargetAtTime(...args){this.events.push(['target',...args]);}
}
class MockNode {
  gain=new MockParam();
  frequency=new MockParam();
  Q=new MockParam();
  connect(node){this.next=node;}
  disconnect(){this.disconnected=true;}
  start(...args){this.startArgs=args;}
  stop(...args){this.stopArgs=args;}
}
class MockContext {
  state='suspended';
  currentTime=1;
  sampleRate=24000;
  destination={};
  sources=[];
  filters=[];
  gains=[];
  static contexts=[];
  constructor(){MockContext.contexts.push(this);}
  resume(){this.state='running';return Promise.resolve();}
  createBuffer(channels, length, rate){
    assert.equal(channels,1);
    assert.equal(rate,this.sampleRate);
    const data=new Float32Array(length);
    return {getChannelData:()=>data};
  }
  createBufferSource(){const n=new MockNode();this.sources.push(n);return n;}
  createBiquadFilter(){const n=new MockNode();this.filters.push(n);return n;}
  createGain(){const n=new MockNode();this.gains.push(n);return n;}
}

test('local sound synthesizes distinct brief filtered-noise envelopes and honors mute and resumed context',async()=>{
  const values=new Map();
  globalThis.localStorage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
  globalThis.window={AudioContext:MockContext,dispatchEvent:()=>{}};
  try {
    assert.equal(soundEnabled(),true);
    playEffect('cut'); // never constructs context without a user gesture
    assert.equal(MockContext.contexts.length,0);
    await unlockSound();
    const audio=MockContext.contexts[0];
    assert.equal(audio.state,'running');
    for(const kind of ['cut','life-loss','elimination','victory']){
      const before=audio.sources.length;
      playEffect(kind);
      assert.equal(audio.sources.length-before,EFFECT_LAYERS[kind].length);
    }
    assert.deepEqual(audio.filters.map(f=>f.type),Array(audio.filters.length).fill('bandpass'));
    for(const source of audio.sources){
      assert.ok(source.startArgs[0]>=audio.currentTime);
      assert.ok(source.stopArgs[0]-source.startArgs[0]<.5);
      assert.ok(source.buffer.getChannelData(0).some(x=>x!==0));
      const envelope=source.next.next.gain.events;
      assert.ok(envelope[0][1]<.001);
      assert.ok(envelope[1][1]<=.15);
      assert.ok(envelope[2][1]<.001);
      source.onended();
      assert.ok(source.disconnected);
    }
    const count=audio.sources.length;
    setSoundEnabled(false);
    assert.equal(values.get(SOUND_KEY),'off');
    playEffect('cut');
    assert.equal(audio.sources.length,count);
    assert.ok(audio.gains[0].gain.events.some(e=>e[0]==='target'&&e[1]===0));
    setSoundEnabled(true);
    audio.state='interrupted';
    await recoverSound();
    assert.equal(audio.state,'running');
    playEffect('cut');
    assert.equal(audio.sources.length,count+1);
    audio.state='closed';
    await unlockSound();
    const reconnected=MockContext.contexts[1];
    assert.equal(reconnected.state,'running');
    playEffect('cut');
    assert.equal(reconnected.sources.length,1);
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
});
