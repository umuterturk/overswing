import test from 'node:test';
import { chapterNote, chapterMix } from '../src/external/chapterMusic.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newOverswing } from '../src/external/engines.js';
import { overswingTension, snapProbability } from '../src/external/overswingTension.js';
import {
  scoreId,
  scores,
  arrangement,
  phraseFor,
  createForgeScore,
  createScoreCache,
  createScoreDecoder,
} from '../src/external/forgeScore.js';

test('the three scores ship with all stems and a cue sheet', () => {
  assert.deepEqual(['menu', 'market', 'cinematic', 1, 2, 3].map(scoreId), [
    'ritual',
    'ritual',
    'ritual',
    'furnace',
    'furnace',
    'iron',
  ]);
  const names = [
    'responses',
    ...Object.keys(scores).flatMap((id) =>
      ['theme', 'drums', 'color'].map((layer) => id + '-' + layer),
    ),
  ];
  for (const name of names) {
    const file = readFileSync(new URL('../public/score/' + name + '.mp3', import.meta.url));
    assert.equal(file.subarray(0, 3).toString(), 'ID3');
    assert.ok(file.length > 200000);
  }
  assert.ok(arrangement(2, 0.1)[1] > arrangement(1, 0.1)[1]);
  assert.ok(arrangement(3, 0.1)[1] > arrangement(2, 0.1)[1]);
  assert.ok(arrangement('market', 0)[0] < arrangement('menu', 0)[0]);
  for (const gate of [1, 2, 3]) {
    const build = arrangement(gate, 0.6),
      risk = arrangement(gate, 0.96);
    assert.ok(risk[1] < build[1] && risk[3] > build[3]);
    assert.notDeepEqual(build, arrangement(gate, 0.6, true));
  }
});

test('risk counts unseen cards, observes strict boundaries, shields, flip caps and bankable wins', () => {
  const d = { ...newOverswing({ seed: 42 }).deal, deck: { length: 40 }, pos: 0, hand: [], S: 9 };
  assert.equal(snapProbability(d), 18 / 40);
  assert.equal(snapProbability({ ...d, S: 0 }, 8), 8 / 40);
  assert.equal(snapProbability({ ...d, pos: 40 }), 0);
  assert.equal(snapProbability({ ...d, flips: 4 }, 10, 4), 0);
  assert.equal(snapProbability({ ...d, hand: [9], discard: [8], pot: [7] }), 15 / 37);
  const danger = { deal: d, gateLevel: 3, target: 800, payout: 800, multiplier: 12 };
  const risk = overswingTension(danger);
  assert.ok(risk > 0.75);
  assert.ok(overswingTension({ ...danger, shield: true }) < 0.25);
  assert.ok(overswingTension({ ...danger, payout: 30 }) < risk);
  assert.ok(overswingTension({ ...danger, multiplier: 1 }) < risk);
  assert.equal(overswingTension({ ...danger, deal: { ...d, T: 800 } }), 0.06);
});
test('scouting changes the score using only the next visible FLIP, even at the narrowest limit', () => {
  const d = { ...newOverswing({ seed: 17 }).deal, S: 7, deck: { length: 40 } };
  const safe = { ...d, scoutNext: 20, scoutSecond: 0 };
  const danger = { ...d, scoutNext: 0, scoutSecond: 20 };
  assert.equal(snapProbability(safe, 7), 0);
  assert.equal(snapProbability(danger, 7), 1);
  assert.equal(snapProbability(danger, 8), 0);
  assert.equal(snapProbability(danger, 7, 0), 0);
  const mix = (deal) =>
    arrangement(
      3,
      overswingTension({
        deal,
        gateLevel: 90,
        rules: { snapLimit: 7 },
      }),
    );
  assert.ok(mix(danger)[1] > mix(safe)[1]);
});

test('musical cues respect Shield, jackpot, and settlement', () => {
  assert.equal(phraseFor({ type: 'flip', snap: true, shielded: true }), 'block');
  assert.equal(phraseFor({ type: 'flip', snap: true }), 'snap');
  assert.equal(phraseFor({ type: 'flip', jackpotTierGained: true }), 'jackpot');
  assert.equal(phraseFor({ type: 'bank', points: 999, settlement: true }), null);
  assert.equal(phraseFor({ type: 'bank', points: 0 }), null);
  assert.equal(phraseFor({ type: 'bank', points: 99 }), 'bank');
  for (const type of ['summon', 'shield', 'clear', 'boss', 'defeat'])
    assert.equal(phraseFor({ type }), type);
});

function graph() {
  const starts = [],
    stops = [],
    pulses = [],
    ramps = [];
  const ctx = {
    currentTime: 1,
    createGain() {
      return {
        connect() {},
        disconnect() {},
        gain: {
          cancelScheduledValues() {},
          setTargetAtTime(...args) {
            ramps.push(args);
          },
        },
      };
    },
    createBufferSource() {
      return {
        playbackRate: {},
        connect() {},
        start(...args) {
          starts.push([this, ...args]);
        },
        stop(t) {
          stops.push(t);
        },
      };
    },
  };
  const cache = {
    get: async (name) => ({
      name,
      duration: (name === 'chapters' ? 20 : name.endsWith('color') ? 120 : 60) + 0.048,
    }),
    select() {},
    preload() {},
  };
  const score = createForgeScore(ctx, {}, cache, (...args) => pulses.push(args));
  return { ctx, starts, stops, score, cache, pulses, ramps };
}
test('sample alignment, unchanged transport across gates 1 and 2, beat mixing and crossfade', async () => {
  const { ctx, starts, stops, score, pulses, ramps } = graph();
  await score.change(1);
  assert.deepEqual(
    starts.map(([s]) => s.loopEnd - s.loopStart),
    [60, 60, 120],
  );
  assert.ok(starts.every(([, t, d]) => t === 1.05 && d === 1105 / 24000));
  ctx.currentTime = 1.7;
  await score.change(2);
  assert.equal(starts.length, 3);
  score.setRisk(0.99);
  assert.ok(ramps.slice(-3).every(([, t]) => t === 1.8));
  score.tick();
  score.tick();
  assert.equal(pulses.length, 2);
  await score.change(3);
  assert.equal(stops.length, 3);
  assert.equal(starts.length, 6);
  assert.ok(starts[3][0].buffer.name.startsWith('iron'));
  score.cue({ type: 'boss' });
  assert.equal(starts.at(-1)[3], 6);
  score.dispose();
  assert.equal(stops.length, 6);
});
test('late downloads cannot revive superseded or disposed scores', async () => {
  const { score, cache, starts } = graph();
  let finish;
  const wait = new Promise((resolve) => {
    finish = resolve;
  });
  const get = cache.get;
  cache.get = async (name) => {
    if (name.startsWith('ritual')) await wait;
    return get(name);
  };
  const slow = score.change('menu');
  await score.change(1);
  finish();
  await slow;
  assert.equal(starts.length, 3);
  assert.ok(starts.every(([s]) => s.buffer.name.startsWith('furnace')));
  const late = score.change(3);
  score.dispose();
  await late;
  assert.equal(starts.length, 3);
});

test('the interactive title uses the existing Ritual and fades it before the gate finishes loading', async () => {
  const { score, cache, starts, stops, ctx } = graph();
  await score.change('menu');
  await score.change('title');
  assert.equal(starts.length, 3);
  assert.ok(starts.every(([s]) => s.buffer.name.startsWith('ritual-')));
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  const get = cache.get;
  cache.get = async name => { await waiting; return get(name); };
  const gate = score.change(1);
  assert.equal(stops.length, 3);
  assert.ok(stops.every(t => t <= ctx.currentTime + .25));
  release();
  await gate;
  assert.equal(starts.length, 6);
  assert.ok(starts.slice(3).every(([s]) => s.buffer.name.startsWith('furnace-')));
  score.dispose();
});

test('chapter instruments follow every chord cycle and thin out for imminent SNAP', () => {
  const bank = readFileSync(new URL('../public/score/chapters.mp3', import.meta.url));
  assert.equal(bank.subarray(0, 3).toString(), 'ID3');
  assert.ok(bank.length > 180000 && bank.length < 230000);
  for (const [id, { bpm }] of Object.entries(scores)) {
    const parts = new Set();
    for (let index = 0; index < 5; index++) {
      const mix = chapterMix(arrangement(3, 0.99), index);
      assert.equal(mix[3], 1);
      assert.equal(chapterNote(id, index, 0, 3, mix[3]), null);
      const notes = Array.from({ length: bpm * 2 }, (_, beat) =>
        chapterNote(id, index, beat, 1, 0),
      );
      assert.deepEqual(notes[0], chapterNote(id, index, bpm * 2, 1, 0));
      assert.ok(notes.some((n) => !n));
      for (const note of notes.filter(Boolean)) {
        assert.equal(note.offset, index * 4);
        assert.ok(note.rate > 0.3 && note.rate < 3);
        assert.ok(note.volume > 0 && note.volume <= 0.3);
      }
      parts.add(notes.map((n) => n?.rate).join(','));
    }
    assert.equal(parts.size, 5);
  }
});

test('map chapter changes keep a single transport and never double-trigger the new part', async () => {
  const { score, ctx, starts } = graph();
  await score.change('menu', 0);
  assert.equal(starts.length, 4);
  const first = starts[3];
  assert.equal(first[0].buffer.name, 'chapters');
  assert.equal(first[1], starts[0][1]);
  await score.change('menu', 4);
  ctx.currentTime = 1.05 + (2 * 60) / 64 - 0.08;
  score.tick();
  score.tick();
  assert.equal(starts.length, 5);
  assert.equal(starts[4][1], 1.05 + (2 * 60) / 64);
  assert.equal(starts[4][2], 16 + 1105 / 24000);
  score.dispose();
  ctx.currentTime += 2;
  score.tick();
  assert.equal(starts.length, 5);
});

test('the page turns preserve Ritual, ride the bridge catch, then resolve home on the village flute', async () => {
  const { score, starts, ctx, ramps } = graph();
  await score.change('menu', 0);
  const scenes = [1, 6, 12, 18, 24, 30, 'dawn'].map(id => 'story:' + id);
  const mixes = new Set();
  for (const scene of scenes) {
    const chapter = scene === 'story:dawn' ? 0 : Math.max(0, Number(scene.slice(6)) / 6 - 1);
    const mix = arrangement(scene, 1);
    assert.equal(mix[3], 0, 'no gate heartbeat');
    assert.ok(mix.every(v => v >= 0 && v <= 1));
    mixes.add(mix.join(','));
    ctx.currentTime += 10;
    await score.change(scene, chapter);
    if (scene === 'story:24') {
      assert.ok(ramps.some(([value, at]) => !value && at === ctx.currentTime + 5.8));
    }
  }
  assert.equal(mixes.size, scenes.length);
  assert.equal(starts.filter(([node]) => node.loop).length, 3);
  const solo = starts.filter(([, at]) => at >= ctx.currentTime + 1);
  assert.equal(solo.length, 10);
  assert.equal(solo[0][2] - solo[1][2], 16);
  assert.ok(solo.every(([node]) => node.buffer.name === 'chapters'));
  await score.change('menu', 0);
  assert.ok(ramps.some(([value, at]) => value === 1 && at === ctx.currentTime));
  score.dispose();
});

test('restart drops stalled audio requests and keeps decoded buffers', async () => {
  const loads = [];
  let online = true;
  const cache = createScoreCache({
    document: {baseURI:'https://example.org/game/'},
    async fetch(url, {signal}) {
      loads.push(url.pathname);
      if (!online) return new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason));
      });
      return {ok:true, arrayBuffer:async()=>new ArrayBuffer(1)};
    },
  }, async bytes => bytes);
  const warm = await cache.get('chapters');
  online = false;
  const stalled = cache.get('ritual-theme');
  cache.cancelPending();
  online = true;
  const fresh = cache.get('ritual-theme');
  await assert.rejects(stalled, {name:'AbortError'});
  assert.equal(await cache.get('chapters'), warm);
  assert.equal(await cache.get('ritual-theme'), await fresh);
  assert.equal(loads.length, 3);
});

test('one lazy decoder serves many files and falls back with intact bytes', async () => {
  let decoders = 0;
  class OfflineAudioContext {
    constructor(){ decoders++; }
    async decodeAudioData(bytes){
      const data = structuredClone(bytes, {transfer:[bytes]});
      if (data.byteLength===3) throw Error('decoder unavailable');
      return data.byteLength;
    }
  }
  const playback = () => ({decodeAudioData:bytes=>'live '+bytes.byteLength});
  const decode = createScoreDecoder({OfflineAudioContext}, playback);
  assert.equal(decoders, 0);
  assert.equal(await decode(new ArrayBuffer(1)), 1);
  assert.equal(await decode(new ArrayBuffer(2)), 2);
  assert.equal(await decode(new ArrayBuffer(3)), 'live 3');
  assert.equal(decoders, 1);
  assert.equal(await createScoreDecoder({}, playback)(new ArrayBuffer(4)), 'live 4');
});
