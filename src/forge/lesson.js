import { signed, stepOverswing, overswingMultiplier, overswingPayout } from '../external/engines.js';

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

// Compare a visible, legal crossing with banking now. Never project a FLIP.
// Suppress the hint when banking wins or when a Crown is decaying.
export function bankLesson(run, crosses, payout, canBank, multiplier, rules) {
  const { engineState: state, effectiveTarget } = run.encounter;
  const d = state.deal;
  const teaching = steeringStep(run) === 'swing';
  if (run.mode !== 'campaign' || (!canBank && !teaching) || !crosses.length || d.crownBonus ||
      run.wildShieldArmed || d.T + payout >= effectiveTarget || payout >= 360 ||
      (run.levelNumber > 5 && d.bankCount < 2)) return null;
  const action = crosses[0];
  const next = stepOverswing(state, action, rules);
  const factor = overswingMultiplier(next.deal);
  if (!next.lastAction?.swung || factor <= multiplier ||
      overswingPayout(next, rules) <= payout) return null;
  return { index: action.index, value: action.direction ? action.direction * 12 : signed(d.hand[action.index]), factor };
}
