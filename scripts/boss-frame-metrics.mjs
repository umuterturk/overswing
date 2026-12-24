import assert from 'node:assert/strict';

export const bosses = ['four', 'press', 'bell', 'hunger', 'chains', 'clock'];
export const cases = [...bosses, 'left', 'zero', 'cross', 'snap'];
const inside = (t, start, end) => start <= t && t < end;
const sorted = (values) => values.slice().sort((a, b) => a - b);
const percentile = (values, p) => sorted(values)[Math.ceil(p * values.length) - 1];
export function median(values) {
  const a = sorted(values);
  return (a[Math.floor(a.length / 2)] + a[Math.ceil(a.length / 2) - 1]) / 2;
}

// Preserve leading/trailing stalls. Gaps are clipped to the measured interval;
// boundary fragments are counted for stalls but never as extra drawn frames.
export function pacing(times, start, end) {
  assert(Number.isFinite(start) && Number.isFinite(end) && end > start);
  assert(
    times.length >= 2 && times.every((t, i) => Number.isFinite(t) && (!i || t >= times[i - 1])),
    'Invalid frame stream',
  );
  const points = times.filter((t) => inside(t, start, end));
  const edges = [start, ...points, end];
  const gaps = edges
    .slice(1)
    .map((t, i) => t - edges[i])
    .filter((g) => g > 0);
  const slow = gaps.filter((g) => g > 33.4).length;
  return {
    count: points.length,
    fps: (points.length * 1000) / (end - start),
    p50: percentile(gaps, 0.5),
    p95: percentile(gaps, 0.95),
    p99: percentile(gaps, 0.99),
    max: Math.max(...gaps),
    over33: slow,
    over50: gaps.filter((g) => g > 50).length,
    slowPct: (100 * slow) / gaps.length,
  };
}

// Provisional 60 Hz lab guardrails. A paired parent comparison uses an identical
// touch window even though the two recoil animations have different timings.
export const limits = {
  1: { p95: 33.5, max: 100, start: 250 },
  4: { p95: 50.5, max: 150, start: 500 },
};
export function metrics(s) {
  const rows = [];
  const raf = s.frames.map(([timestamp]) => timestamp);
  const wall = s.frames.map(([, now]) => now);
  function add(scene, start, end, extra = {}) {
    assert(wall.at(-1) >= end && s.sync >= end, scene + ' capture ended early');
    const tasks = s.tasks.filter(([t, ms]) => t < end && t + ms > start);
    rows.push({
      build: s.build,
      rate: s.rate,
      round: s.round,
      scene,
      start,
      end,
      draw: pacing(s.draws, start, end),
      raf: pacing(raf, start, end),
      wall: pacing(wall, start, end),
      longTasks: s.longTaskAPI ? tasks.length : null,
      ...extra,
    });
  }
  if (bosses.includes(s.name)) {
    // Include setup stalls in the full cast. Also isolate the visible phase.
    const onset = s.casts[0].at;
    const end = s.cast + 2400;
    add('cast/' + s.name, s.cast, end, { startup: onset - s.cast });
    add('active/' + s.name, onset, end);
  }
  if (!s.move) return rows;
  const name = s.name === 'four' ? 'right' : s.name;
  const overlaps = Object.entries(s.strokes)
    .filter(([, [a, b]]) => a && b)
    .map(([t]) => +t);
  add('touch/' + name, s.touch, s.touch + 1000, {
    overlap: overlaps.filter((t) => inside(t, s.touch, s.touch + 1000)).length,
    input: s.move - s.touch,
  });
  if (s.state.reset) {
    const { start, duration } = s.kicks[0];
    const extra = { overlap: overlaps.filter((t) => inside(t, start, start + duration)).length };
    if (s.build === 'candidate') {
      // Counts are timing opportunities, not proof of pixel displacement.
      for (const [peak, lo, hi] of [
        ['kick', 0.08, 0.2],
        ['return', 0.32, 0.42],
      ]) {
        const hit = (t) => inside(t, start + lo * duration, start + hi * duration);
        extra[peak + 'Raf'] = raf.filter(hit).length;
        extra[peak + 'Draw'] = s.draws.filter(hit).length;
      }
    }
    add('recoil/' + name, start, start + duration, extra);
  }
  if (name === 'right') {
    const { start, period } = s.bloom;
    const kick = s.kicks[0];
    const lo = start + 0.71 * period,
      hi = start + 0.95 * period;
    add('fracture/bloom', lo, hi, {
      overlap: overlaps.filter((t) => inside(t, lo, hi) && inside(t, kick.start, kick.start + kick.duration))
        .length,
    });
    add('fracture/renew', start + 0.92 * period, start + period + 200, { redraws: s.changes.length });
  }
  return rows;
}

export function validate(report) {
  assert(report.schema === 1 && report.complete, 'Incomplete run');
  assert.deepEqual(report.cases, cases);
  assert.deepEqual(report.rates, [1, 4]);
  assert(Number.isInteger(report.rounds) && report.rounds > 0);
  assert(report.builds[0].label === 'candidate');
  const expected = new Set();
  for (const b of report.builds)
    for (const rate of report.rates)
      for (let i = 1; i <= report.rounds; i++)
        for (const name of cases) {
          if (b.label === 'parent' && bosses.includes(name) && name !== 'four') continue;
          expected.add([b.label, rate, i, name].join('/'));
        }
  for (const s of report.samples) {
    assert(expected.delete([s.build, s.rate, s.round, s.name].join('/')), 'Duplicate or unexpected sample');
    assert.equal(!!s.move, !bosses.includes(s.name) || s.name === 'four');
    assert.equal(s.state.reset, ['four', 'left', 'zero'].includes(s.name));
    assert(!s.hidden && s.draws.length && s.frames.length);
  }
  assert(!expected.size, 'Missing samples: ' + [...expected]);
}

// Median per run, so a busy run with fewer frames has equal weight.
export function summarize(rows) {
  const groups = Map.groupBy(rows, (r) => [r.build, r.rate, r.scene].join('/'));
  return Array.from(groups.values(), (group) => {
    const { build, rate, scene } = group[0];
    const med = (f) => median(group.map(f));
    const summary = {
      build,
      rate,
      scene,
      runs: group.length,
      fps: med((r) => r.draw.fps),
      p95: med((r) => r.draw.p95),
      max: med((r) => r.draw.max),
      worst: Math.max(...group.map((r) => r.draw.max)),
      slowPct: med((r) => r.draw.slowPct),
      raf95: med((r) => r.raf.p95),
      wall95: med((r) => r.wall.p95),
      wallMax: med((r) => r.wall.max),
      over50: med((r) => r.draw.over50),
      longTasks: med((r) => r.longTasks),
    };
    for (const key of ['input', 'startup', 'overlap', 'redraws'])
      if (key in group[0]) summary[key] = med((r) => r[key]);
    if (scene.startsWith('recoil/') || scene === 'fracture/bloom' || scene === 'touch/snap')
      summary.missedOverlap = group.filter((r) => !r.overlap).length;
    if ('kickDraw' in group[0]) {
      summary.bothDraw = group.filter((r) => r.kickDraw && r.returnDraw).length;
      summary.bothRaf = group.filter((r) => r.kickRaf && r.returnRaf).length;
    }
    return summary;
  });
}

export function violations(summaries) {
  const failures = [];
  for (const s of summaries) {
    if (s.missedOverlap)
      failures.push(
        s.rate +
          'x ' +
          s.scene +
          ' ' +
          s.build +
          ' missed particle overlap in ' +
          s.missedOverlap +
          '/' +
          s.runs,
      );
  }
  for (const s of summaries.filter((s) => s.build === 'candidate')) {
    const k = s.rate + 'x ' + s.scene;
    const limit = limits[s.rate];
    if (s.scene.startsWith('cast/')) {
      if (s.startup > limit.start) failures.push(k + ' slow onset');
    } else {
      if (s.p95 > limit.p95) failures.push(k + ' p95');
      if (s.max > limit.max) failures.push(k + ' long stall');
      if (s.raf95 > limit.p95) failures.push(k + ' rAF p95');
      if (s.wallMax > limit.max) failures.push(k + ' callback stall');
      if (s.bothDraw != null && s.bothDraw <= s.runs / 2) failures.push(k + ' missed peak draws');
    }
    if (!s.scene.startsWith('touch/')) continue;
    const ref = summaries.find((r) => r.build === 'parent' && r.scene === s.scene && r.rate === s.rate);
    if (!ref) continue;
    if (s.p95 > ref.p95 * 1.2 && s.p95 - ref.p95 > 8) failures.push(k + ' vs parent p95');
    if (s.fps < ref.fps * 0.85 && ref.fps - s.fps > 5) failures.push(k + ' vs parent draw rate');
  }
  return failures;
}
