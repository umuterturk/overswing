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
