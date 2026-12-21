// Settle exactly at the new amount. Even a single point has a visible beat.
export function countFrame(from, to, t) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  return from + Math.round((to - from) * t * t * (3 - 2 * t));
}

// Gate 2 repeats FLIP before introducing the hand. The first successful
// crossing earns the new tier. On restore derive the lesson from the deal.
export function steeringStep(run) {
  if (!run.opening || !run.encounter.guided || run.encounterIndex !== 1) return null;
  const d = run.encounter.engineState.deal;
  if (d.T >= run.encounter.effectiveTarget) return 'banked';
  if (d.flips < 2) return 'flip';
  if (!d.W) return 'hand';
  return d.plays === 3 ? 'swing' : 'practice';
}
