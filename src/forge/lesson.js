import { signed, stepOverswing, overswingMultiplier, overswingPayout } from '../external/engines.js';

// Settle exactly at the new amount. Even a single point has a visible beat.
export function countFrame(from, to, t) {
  if (t <= 0) return from;
  if (t >= 1) return to;
  return from + Math.round((to - from) * t * t * (3 - 2 * t));
}

// Derive the reveal from the deal so reloading never replays an impact.
export function steeringStep(run) {
  if (!run.opening || !run.encounter.guided) return null;
  const {deal:d,lastAction:last} = run.encounter.engineState;
  if (d.T >= run.encounter.effectiveTarget) return 'banked';
  if (run.encounter.decisionOpening && run.encounterIndex === 0)
    return last?.type === 'steer' && last.swung ? 'swing' : null;
  if (run.encounterIndex === 0 && d.plays === (run.encounter.pairedOpening ? 5 : 2) && d.W > 0) return 'swing';
  if (run.encounter.decisionOpening && run.encounterIndex === 1) {
    if (!d.flips && d.plays >= 2) return 'draw';
    if (last?.type === 'flip' && last.flipTierGained && d.flipFactor > 1) return 'factor';
    return null;
  }
  if (run.encounterIndex === 1 && (run.encounter.twoFlipOpening ? d.plays >= 2 : !d.hand.length)) {
    if (!d.flips) return 'draw';
    if (d.flips === 1) return 'factor';
  }
  if (run.encounterIndex === 2 && d.flips === (run.encounter.decisionOpening ? 1 : 2) && d.plays === 2 &&
      last?.type === 'flip' && last.swung) return 'jackpot';
  return null;
}

// Compare a visible, legal crossing with banking now. Never project a FLIP.
// Suppress the hint when banking wins or when a Crown is decaying.
export function bankLesson(run, crosses, payout, canBank, multiplier, rules) {
  const { engineState: state, effectiveTarget } = run.encounter;
  const d = state.deal;
  if (run.mode !== 'campaign' || !canBank || !crosses.length || d.crownBonus ||
      run.wildShieldArmed || d.T + payout >= effectiveTarget || payout >= 360 ||
      (run.levelNumber > 5 && d.bankCount < 2)) return null;
  const action = crosses[0];
  const next = stepOverswing(state, action, rules);
  const factor = overswingMultiplier(next.deal);
  if (!next.lastAction?.swung || factor <= multiplier ||
      overswingPayout(next, rules) <= payout) return null;
  return { index: action.index, value: action.direction ? action.direction * 12 : signed(d.hand[action.index]), factor };
}
