import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  createOverswingAudio,musicGainForVolume,sfxGainForVolume
} from '../src/external/overswingAudio.js';

function fakeAudioHost(){
  const contexts=[],timers=new Set();
  let oscillators=0;
  const param=()=>({
    value:0,
    setValueAtTime(value){this.value=value;},
    setTargetAtTime(value){this.value=value;},
    cancelScheduledValues(){},
    exponentialRampToValueAtTime(){},
    linearRampToValueAtTime(){}
  });
  const node=()=>({
    connect(){return this;},disconnect(){},start(){},stop(){},
    gain:param(),frequency:param(),threshold:param(),knee:param(),
    ratio:param(),attack:param(),release:param()
  });
  class FakeAudioContext{
    constructor(){
      this.state='running';this.currentTime=0;this.sampleRate=8000;
      this.destination=node();this.gains=[];this.sources=[];
      contexts.push(this);
    }
    createGain(){
      const n=node();this.gains.push(n.gain);return n;
    }
    createOscillator(){oscillators++;return node();}
    createDynamicsCompressor(){return node();}
    createBuffer(channels,frames,rate){
      const data=new Float32Array(frames);
      return {duration:frames/rate,getChannelData:()=>data};
    }
    createBufferSource(){
      const source={...node(),buffer:null,playbackRate:param(),stop(at){this.end=at;}};
      this.sources.push(source);
      return source;
    }
    createBiquadFilter(){return {...node(),type:'lowpass'};}
    suspend(){
      this.state='suspended';this.onstatechange?.();return Promise.resolve();
    }
    resume(){
      this.state='running';this.onstatechange?.();return Promise.resolve();
    }
    close(){
      this.state='closed';this.onstatechange?.();return Promise.resolve();
    }
  }
  return {
    host:{AudioContext:FakeAudioContext,
      setInterval(fn){timers.add(fn);return fn;},
      clearInterval(fn){timers.delete(fn);}},
    contexts,timers,get oscillators(){return oscillators;}
  };
}

test('title sweep uses a soft, cached voice and fades on replacement, mute and Play',()=>{
  const fake=fakeAudioHost();
  const audio=createOverswingAudio(fake.host);
  const strike=direction=>audio.play({type:'titleSwing',direction});
  audio.setScene('title');
  strike(1);
  assert.equal(fake.contexts.length,0,'no eager audio');
  audio.unlock();
  const ctx=fake.contexts[0];
  strike(-1);
  strike(1);
  const [left,right]=ctx.sources;
  assert.equal(left.buffer.duration,.72);
  assert.equal(left.buffer,right.buffer);
  assert.ok(left.playbackRate.value<right.playbackRate.value);
  const samples=left.buffer.getChannelData(0);
  assert.ok(samples.every(n=>Number.isFinite(n)&&Math.abs(n)<1));
  const peak=Math.max(...samples.map(Math.abs));
  assert.ok(peak>.20&&peak<.36,'a quiet sweep with no sharp attack');
  assert.equal(Math.abs(samples[0]),0);
  assert.equal(Math.abs(samples.at(-1)),0);
  assert.ok(left.end<.03);
  left.onended();
  audio.setScene(1);
  assert.ok(right.end<.03);
  strike(1);
  assert.equal(ctx.sources.length,2,'late title tap during play is silent');
  audio.setScene('title');
  strike(1);
  audio.setSfxVolume(0);
  strike(1);
  assert.equal(fake.contexts.length,1);
  assert.equal(ctx.sources.length,3);
  assert.equal(ctx.state,'closed');
  audio.dispose();
});

test('sleep, interrupted output, stale running contexts and retries rebuild safely',async()=>{
  const fake=fakeAudioHost();
  const audio=createOverswingAudio(fake.host);
  audio.resume();
  assert.equal(fake.contexts.length,0,'wake must not autoplay before a gesture');
  audio.setTrack(3);
  audio.setSfxVolume(50);
  audio.setMusicVolume(25);
  assert.equal(fake.contexts.length,1);
  assert.equal(fake.timers.size,1);
  const first=fake.contexts[0];
  assert.equal(first.gains[1].value,musicGainForVolume(25));
  assert.equal(first.gains[2].value,sfxGainForVolume(50));

  audio.suspend();
  assert.equal(fake.timers.size,0,'sleep stops the scheduler');
  assert.equal(first.state,'closed','sleep retires the potentially stuck context');
  audio.resume();
  assert.equal(fake.contexts.length,1,'focus alone never creates new audio');
  assert.equal(fake.timers.size,0,'the next gesture must reactivate audio');

  audio.unlock(); // First tap after screen unlock, without touching settings.
  await Promise.resolve();
  assert.equal(fake.contexts.length,2);
  assert.equal(fake.timers.size,1);
  audio.unlock();audio.resume();audio.unlock();
  assert.equal(fake.timers.size,1,'repeated gestures do not duplicate timers');
  assert.equal(fake.contexts.length,2);
  assert.equal(audio.musicVolume,25);
  assert.equal(audio.trackId,3);

  const second=fake.contexts[1];
  second.state='interrupted';
  second.onstatechange?.();
  assert.equal(fake.timers.size,0,'WebKit interruption invalidates the context');
  assert.equal(second.state,'closed');
  audio.unlock();
  assert.equal(fake.contexts.length,3);
  assert.equal(fake.timers.size,1,'next gesture rebuilds after interruption');

  const third=fake.contexts[2];
  // Some WebKit versions say running even while sending silent samples.
  assert.equal(third.state,'running');
  audio.restart(); // Explicit RECOVER button forces a new graph.
  assert.equal(fake.contexts.length,4,'restart replaces even a running context');
  assert.equal(fake.timers.size,1);
  assert.equal(third.state,'closed');
  const fourth=fake.contexts[3];
  assert.equal(fourth.gains[1].value,musicGainForVolume(25));
  assert.equal(fourth.gains[2].value,sfxGainForVolume(50));
  assert.equal(fourth.gains[3+3].value,1,'selected theme survives');
  const before=fake.oscillators;
  audio.play({type:'flip',card:3});
  assert.ok(fake.oscillators>before,'sound effects work after recreation');

  fourth.state='closed';
  fourth.onstatechange?.();
  assert.equal(fake.timers.size,0);
  audio.unlock();
  assert.equal(fake.contexts.length,5,'closed context recovers on gesture');
  assert.equal(fake.timers.size,1);

  audio.setMusicVolume(0);
  assert.equal(fake.timers.size,0);
  audio.suspend();
  audio.resume();
  audio.unlock();
  assert.equal(fake.timers.size,0,'muted music never autoplays');
  assert.equal(audio.musicVolume,0);
  audio.dispose();
  assert.equal(fake.timers.size,0);
});

test('mobile page restoration and fresh gestures are both wired for Safari',()=>{
  const hook=readFileSync(
    new URL('../src/external/useOverswingSound.js',import.meta.url),'utf8');
  assert.match(hook,/addEventListener\('visibilitychange'/);
  assert.match(hook,/addEventListener\('pageshow'/);
  assert.match(hook,/addEventListener\('pagehide'/);
  assert.match(hook,/addEventListener\('focus'/);
  assert.match(hook,/addEventListener\('pointerdown'/);
  assert.match(hook,/addEventListener\('touchstart'/);
  assert.match(hook,/audioRef\.current\?\.unlock\(\)/);
  assert.match(hook,/audioRef\.current\?\.resume\(\)/);
  assert.match(hook,/audioRef\.current\?\.suspend\(\)/);
});

test('a failed first audio device open leaves music eligible for retry',()=>{
  const fake=fakeAudioHost();
  const Context=fake.host.AudioContext;
  let attempts=0;
  fake.host.AudioContext=class extends Context {
    constructor(){
      if(++attempts===1)throw new DOMException('Audio device busy','NotSupportedError');
      super();
    }
  };
  const audio=createOverswingAudio(fake.host);
  audio.setSfxVolume(0);
  assert.equal(audio.setMusicVolume(25),0);
  assert.equal(audio.musicVolume,0);
  assert.equal(audio.musicOn,false);
  assert.equal(fake.timers.size,0);
  assert.equal(audio.setMusicVolume(25),25);
  assert.equal(audio.musicOn,true);
  assert.equal(fake.contexts.length,1);
  assert.equal(fake.timers.size,1);
  audio.dispose();
});

test('a restricted audio session API does not block ordinary Web Audio',()=>{
  const fake=fakeAudioHost();
  fake.host.navigator={get audioSession(){throw new DOMException('Blocked','SecurityError');}};
  const audio=createOverswingAudio(fake.host);
  assert.equal(audio.setMusicVolume(25),25);
  assert.equal(fake.timers.size,1);
  audio.dispose();
});

test('a frozen clock recovers on a later gesture without replacing slow or healthy contexts',async()=>{
  const fake=fakeAudioHost();
  let now=0;
  fake.host.performance={now:()=>now};
  const audio=createOverswingAudio(fake.host);
  audio.setSfxVolume(50);
  audio.setMusicVolume(25);
  const [first]=fake.contexts;
  let finish;
  first.state='suspended';
  first.onstatechange();
  first.resume=()=>new Promise(resolve=>{finish=resolve;});
  audio.unlock();
  now=300;
  audio.unlock();
  assert.equal(fake.contexts.length,1,'events from the same touch share one graph');
  now=1300;
  audio.unlock();
  assert.equal(first.state,'closed');
  assert.equal(fake.contexts.length,2);
  finish();
  await Promise.resolve();
  assert.equal(fake.timers.size,1,'a late resume cannot start another scheduler');

  const second=fake.contexts[1];
  now=5000;
  second.currentTime=3.7;
  audio.unlock();
  assert.equal(fake.contexts.length,2,'an advancing clock survives a long pause between taps');
  now=7000;
  audio.unlock();
  assert.equal(second.state,'closed','running alone does not guarantee clock progress');
  const third=fake.contexts[2];
  assert.equal(third.gains[1].value,musicGainForVolume(25));
  assert.equal(third.gains[2].value,sfxGainForVolume(50));
  assert.equal(fake.timers.size,1);
  audio.dispose();
});
