// node scripts/check-boss-frames.mjs boss-frames.json [summary.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { metrics, summarize, validate, violations, limits } from './boss-frame-metrics.mjs';

const raw = JSON.parse(readFileSync(process.argv[2] || 'boss-frames.json', 'utf8'));
validate(raw);
const rows = raw.samples.flatMap(metrics);
const summary = summarize(rows);
const failures = violations(summary);
if (process.argv[3])
  writeFileSync(
    process.argv[3],
    JSON.stringify(
      {
        environment: raw.environment,
        builds: raw.builds,
        rounds: raw.rounds,
        limits,
        failures,
        summary,
        rows,
      },
      null,
      2,
    ) + '\n',
  );
console.table(
  summary.map(({ build, rate, scene, fps, p95, max, worst, raf95, wall95, slowPct, bothDraw, bothRaf }) => ({
    build,
    rate,
    scene,
    drawsPerSec: fps.toFixed(1),
    p95: p95.toFixed(1),
    max: max.toFixed(1),
    worst: worst.toFixed(1),
    raf95: raf95.toFixed(1),
    wall95: wall95.toFixed(1),
    slowPct: slowPct.toFixed(1),
    bothDraw,
    bothRaf,
  })),
);
if (raw.rounds < 3) {
  console.error('Exploratory run. The regression gate requires at least three rounds.');
  process.exitCode = 2;
} else if (failures.length) {
  console.error('Frame guardrails failed\n' + failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Frame guardrails passed');
}
