import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cases,
  median,
  metrics,
  pacing,
  summarize,
  validate,
  violations,
} from '../scripts/boss-frame-metrics.mjs';

test('pacing counts actual draws and includes a gap across either window edge', () => {
  const p = pacing([20, 120, 140, 240, 350], 100, 300);
  assert.equal(p.count, 3);
  assert.equal(p.fps, 15);
  assert.equal(p.p50, 20);
  assert.equal(p.p95, 100);
  assert.equal(p.max, 100);
  assert.equal(p.over50, 2);
  assert.equal(p.slowPct, 50);
  const stalled = pacing([0, 500], 100, 400);
  assert.equal(stalled.fps, 0);
  assert.equal(stalled.max, 300);
  assert.throws(() => pacing([20, 10], 0, 50));
  assert.throws(() => pacing([], 0, 50));
});

test('late callbacks can miss recoil peaks while the compositor continues to draw', () => {
  const draws = Array.from({ length: 201 }, (_, i) => i * 10);
  const frames = draws.filter((t) => t < 400 || t >= 610).map((t) => [t, t + 1]);
  const s = {
    build: 'candidate',
    round: 1,
    rate: 1,
    name: 'zero',
    touch: 200,
    move: 300,
    frames,
    draws,
    sync: 2000,
    tasks: [[350, 210]],
    longTaskAPI: true,
    strokes: { 500: [12, 6] },
    state: { reset: true },
    kicks: [{ start: 400, duration: 340 }],
  };
  const rows = metrics(s);
  const hit = rows[1];
  assert.equal(hit.scene, 'recoil/zero');
  assert.equal(hit.overlap, 1);
  assert.equal(hit.kickRaf + hit.returnRaf, 0);
  assert(hit.kickDraw && hit.returnDraw);
  assert.equal(hit.longTasks, 1);
  const failures = violations(summarize(rows));
  assert(failures.includes('1x recoil/zero rAF p95'));
  assert(!failures.includes('1x recoil/zero p95'));
  assert.throws(() => metrics({ ...s, sync: 730 }), /early/);
});

test('one noisy sample cannot outvote two healthy runs', () => {
  assert.equal(median([1, 2, 100, 3]), 2.5);
  const rows = [15, 17, 200].map((ms) => {
    const stream = { fps: 1000 / ms, p95: ms, max: ms, over50: 0, slowPct: 0 };
    return {
      scene: 'active/bell',
      rate: 1,
      build: 'candidate',
      draw: stream,
      raf: stream,
      wall: stream,
      longTasks: 0,
    };
  });
  const [s] = summarize(rows);
  assert.equal(s.worst, 200);
  assert.equal(s.p95, 17);
  assert.deepEqual(violations([s]), []);
  assert.deepEqual(violations([{ ...s, p95: 44 }]), ['1x active/bell p95']);
  assert.deepEqual(violations([{ ...s, bothDraw: 1 }]), ['1x active/bell missed peak draws']);
});

test('paired regression can fail independently of absolute budgets', () => {
  const item = { scene: 'touch/right', rate: 1, build: 'candidate', p95: 30, fps: 48 };
  const parent = { ...item, build: 'parent', p95: 20, fps: 59 };
  assert.deepEqual(violations([item, parent]), [
    '1x touch/right vs parent p95',
    '1x touch/right vs parent draw rate',
  ]);
  assert.deepEqual(violations([{ ...item, p95: 24, fps: 56 }, parent]), []);
});

test('a partial, missing or duplicated run cannot pass', () => {
  const fixture = {
    schema: 1,
    rounds: 1,
    rates: [1, 4],
    cases,
    builds: [{ label: 'candidate' }],
    samples: [],
  };
  assert.throws(() => validate(fixture), /Incomplete/);
  fixture.complete = true;
  assert.throws(() => validate(fixture), /Missing/);
  const s = {
    build: 'candidate',
    round: 1,
    rate: 1,
    name: 'press',
    state: { reset: false },
    draws: [1],
    frames: [[1, 1]],
  };
  assert.throws(() => validate({ ...fixture, samples: [s, s] }), /Duplicate/);
});

test('particles on separate ticks fail even when both canvases drew during the bloom', () => {
  const draws = Array.from({ length: 401 }, (_, i) => i * 16);
  const s = {
    build: 'candidate',
    round: 1,
    rate: 1,
    name: 'four',
    touch: 3500,
    move: 3600,
    cast: 20,
    casts: [{ at: 180 }],
    frames: draws.map((t) => [t, t + 1]),
    draws,
    sync: 6400,
    tasks: [],
    longTaskAPI: true,
    strokes: { 3808: [12, 0], 3824: [0, 6] },
    state: { reset: true },
    kicks: [{ start: 3750, duration: 340 }],
    bloom: { start: 100, period: 4700 },
    changes: [4800],
  };
  const failures = violations(summarize(metrics(s)));
  assert(failures.some((f) => f.includes('fracture/bloom candidate missed particle overlap')));
  s.strokes[3808][1] = 8;
  assert.deepEqual(violations(summarize(metrics(s))), []);
});
