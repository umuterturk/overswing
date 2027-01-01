import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFoley, relicThemes } from '../src/external/forgeFoley.js';
import { LAST_FLAME } from '../src/external/overswingJourneyContent.js';
import { effectForAction } from '../src/external/overswingAudio.js';
import clips from '../src/external/foleyIndex.js';

test('all relic discoveries have distinct finite motifs', () => {
  const themes = LAST_FLAME.relics.map((r) => relicThemes[r.id]);
  assert.equal(themes.length, 30);
  assert.equal(new Set(themes.map((t) => t.join(','))).size, themes.length);
  for (const notes of themes)
    assert.ok(notes.length >= 3 && notes.every((hz) => hz > 100 && hz < 1600));
});
test('shield activation and shuffle use the effects channel separately from music', () => {
  assert.equal(effectForAction({ type: 'shield' }), 'shield');
  assert.equal(effectForAction({ type: 'wild', wildId: 'shuffle' }), 'shuffle');
  assert.equal(effectForAction({ type: 'steer', polarityReversed: true }), 'steer');
  assert.equal(effectForAction({ type: 'wild', wildId: 'unknown' }), null);
});
test('effect windows are separated and both compressed assets ship offline', () => {
  for (const name of ['foley', 'rooms']) {
    const bytes = readFileSync(new URL('../public/score/' + name + '.mp3', import.meta.url));
    assert.ok(bytes.length > 100000 && bytes.length < 500000);
  }
  let end = -0.05;
  for (const clip of Object.values(clips).filter(Array.isArray)) {
    const [start, duration] = clip;
    assert.ok(start - end >= 0.049 && duration > 0);
    end = start + duration;
  }
  assert.ok(clips.seconds > end);
});
function graph() {
  const starts = [],
    stops = [];
  const ctx = {
    currentTime: 1,
    createGain: () => ({
      connect() {},
      disconnect() {},
      gain: { cancelScheduledValues() {}, setTargetAtTime() {} },
    }),
    createBufferSource: () => ({
      connect() {},
      disconnect() {},
      start(...args) {
        starts.push({ node: this, args });
      },
      stop() {
        stops.push(this);
      },
    }),
  };
  return { ctx, starts, stops };
}
const flush = () => new Promise((r) => setImmediate(r));
test('Burn plays a single gate-warmed ignition with WebKit delay compensation', async () => {
  assert.equal(effectForAction({ type: 'burn', card: 4 }), 'burn');
  const asset = readFileSync(new URL('../public/score/burn.mp3', import.meta.url));
  assert.equal(asset.subarray(0, 3).toString(), 'ID3');
  assert.ok(asset.length > 5000 && asset.length < 20000);
  for (const delay of [0, 1105 / 24000]) {
    const { ctx, starts, stops } = graph();
    const burn = { duration: 0.9 + delay };
    const loads = [];
    const fx = createFoley(ctx, {}, {
      get: async name => {
        loads.push(name);
        return name === 'burn' ? burn : { duration: 60 };
      },
    });
    fx.change('menu');
    assert.ok(!loads.includes('burn'));
    fx.change(1);
    assert.equal(fx.hit('burn', 1), false);
    await flush();
    const ignitions = () => starts.filter(s => s.node.buffer === burn);
    assert.equal(ignitions().length, 0, 'no stale ignition on decode');
    fx.change(2);
    assert.equal(loads.filter(name => name === 'burn').length, 1);
    assert.equal(fx.hit('burn', 2), true);
    assert.deepEqual(ignitions().map(s => s.args), [[2, delay, 0.9]]);
    fx.dispose();
    assert.ok(stops.includes(ignitions()[0].node));
    assert.equal(fx.hit('burn', 3), false);
  }
});
test('all five rooms loop in sync, gate changes keep the same room, rapid taps have a voice limit', async () => {
  const { ctx, starts, stops } = graph();
  const effects = createFoley(
    ctx,
    {},
    { get: async (name) => ({ duration: name === 'rooms' ? 60 : clips.seconds }) },
  );
  effects.change('menu');
  effects.change(1, 0);
  await flush();
  for (let i = 0; i < 5; i++) {
    effects.change(2, i);
    effects.change(3, i);
    assert.equal(starts.length, i + 1);
    assert.equal(starts[i].node.loopStart, i * 12);
    assert.equal(starts[i].node.loopEnd, i * 12 + 12);
  }
  effects.change('menu');
  assert.equal(stops.length, 5);
  for (let i = 0; i < 20; i++) assert.ok(effects.hit('flip', 1));
  assert.deepEqual(
    starts.slice(5, 9).map((s) => s.args[1]),
    [0, 0.53, 1.06, 0],
  );
  assert.equal(starts.length - stops.length, 10);
  effects.dispose();
  assert.equal(starts.length, stops.length);
  assert.equal(effects.hit('bank', 2), false);
});
test('late ambience downloads cannot start playback after mute or background', async () => {
  const { ctx, starts } = graph();
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const effects = createFoley(ctx, {}, { get: () => pending });
  effects.change(1, 0);
  effects.dispose();
  finish({ duration: 60 });
  await flush();
  assert.equal(starts.length, 0);
});

test('story Foley locks to the film clock, not the decode time or the first gesture', async () => {
  const bytes = readFileSync(new URL('../public/score/story.mp3', import.meta.url));
  assert.equal(bytes.subarray(0, 3).toString(), 'ID3');
  const { ctx, starts, stops } = graph();
  const fx = createFoley(ctx, {}, { get: async name => ({ name, duration: 34 }) });
  const cues = () => starts.filter(({ node }) => node.buffer.name === 'story');
  fx.change('story:1');
  await flush();
  assert.deepEqual(cues()[0].args, [3.7, 0, 5]);
  fx.change('story:1');
  await flush();
  assert.equal(cues().length, 1);
  fx.change('menu');
  assert.ok(stops.includes(cues()[0].node));

  // If audio resumes between the two pairs of knocks, skip the first pair.
  fx.change('story:18', 2, 4.8);
  await flush();
  assert.deepEqual(cues()[1].args, [1, 13, 2]);
  fx.change('story:24', 3, 19);
  await flush();
  assert.equal(cues().length, 2);
  fx.dispose();
});

test('skipping, restarting, or muting while a story downloads never resurrects its cues', async () => {
  const { ctx, starts } = graph();
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  const cache = { get: name => name === 'story' ? pending : Promise.resolve({ name, duration: 60 }) };
  const fx = createFoley(ctx, {}, cache);
  fx.change('story:30', 4);
  fx.change('story:dawn', 0);
  fx.change('menu');
  fx.change('story:30', 4);
  const muted = createFoley(ctx, {}, cache);
  muted.change('story:1');
  muted.dispose();
  ctx.currentTime = 4;
  finish({ name: 'story', duration: 34 });
  await flush();
  const cues = starts.filter(({ node }) => node.buffer.name === 'story');
  assert.deepEqual(cues.map(cue => cue.args), [[4, 22, 5]]);
  fx.dispose();
});

test('a fresh gesture retries a failed effects bank and room in the same gate',async()=>{
  const {ctx,starts}=graph();
  let online=false;
  const effects=createFoley(ctx,{},{
    async get(name){
      if(!online)throw Error('offline');
      return {duration:name==='rooms'?60:clips.seconds};
    }
  });
  effects.change(1);
  await flush();
  assert.equal(effects.hit('flip',1),false);
  online=true;
  effects.retry();
  effects.retry();
  await flush();
  assert.equal(starts.length,1,'only one room loop');
  assert.equal(effects.hit('flip',1),true);
  effects.dispose();
});
