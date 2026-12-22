import {curseView,forecast} from "./overswingCurses.js";
import { signed, overswingMultiplier, overswingPayout } from './engines.js';
import { CAMPAIGN_LEVELS } from './overswingCampaign.js';
import { LAST_FLAME } from './overswingJourneyContent.js';

const GATES_PER_LEVEL = LAST_FLAME.encounters.length;
export const OVERSWING_CARD_POOL = 40;
export const OVERSWING_MAX_GATE_LEVEL = CAMPAIGN_LEVELS.length * GATES_PER_LEVEL;
const clamp = (n) => Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));

// Estimate from public information alone. Never read the hidden deck order.
export function snapProbability(deal, limit = 10, maxFlips = null) {
  if (deal.pos >= deal.deck.length || (maxFlips != null && deal.flips >= maxFlips)) return 0;
  const view=curseView(deal,{snapLimit:limit});
  // A Jack or Oracle preview replaces uncertainty for this FLIP only.
  if (deal.scoutNext != null) return Number(forecast(view,deal.S,signed(deal.scoutNext)).snap);
  const seen = new Set([...deal.hand, ...deal.pot, ...deal.discard]);
  let total = 0,
    unsafe = 0;
  for (let id = 0; id < OVERSWING_CARD_POOL; id++) {
    if (seen.has(id)) continue;
    total++;
    if (forecast(view,deal.S,signed(id)).snap) unsafe++;
  }
  return total ? unsafe / total : 0;
}
export function overswingTension({
  deal,
  target = 3000,
  gateLevel = 1,
  rules = {},
  shield = false,
  payout,
  multiplier,
} = {}) {
  if (!deal || deal.T >= target) return 0.06;
  const remaining = target - deal.T;
  const flips = Math.max(
    0,
    Math.min(deal.deck.length - deal.pos, (rules.maxFlips ?? 40) - deal.flips),
  );
  const depletion = 1 - clamp((flips + deal.hand.length) / 40);
  const progress = clamp(deal.T / target);
  const pressure = clamp(0.35 * progress + depletion * (1 - 0.45 * progress));
  const gate = ((gateLevel - 1) % GATES_PER_LEVEL) / (GATES_PER_LEVEL - 1);
  const campaign = clamp((gateLevel - 1) / (OVERSWING_MAX_GATE_LEVEL - 1));
  const probability = snapProbability(deal, rules.snapLimit, rules.maxFlips);
  const stake = clamp((payout ?? overswingPayout({ deal }, rules)) / remaining);
  const leverage = clamp(Math.log2(multiplier ?? overswingMultiplier(deal)) / 3.5);
  // Escalate near a coin toss. A protected pot retains strategic pressure.
  const danger = 0.3 * clamp(probability * 2) + 0.25 * stake + 0.1 * leverage;
  return +clamp(
    0.06 + 0.2 * pressure + 0.1 * gate + 0.05 * campaign + danger * (shield ? 0.08 : 1),
  ).toFixed(3);
}
export function musicLayerMix(tension) {
  const t = clamp(tension);
  // Keep volume nearly flat. Musical intensity comes from bass sequencing,
  // syncopation, drum patterns, filter movement and arrangement changes.
  return {
    bass: +(0.84 + 0.08 * t).toFixed(4),
    percussion: +(0.84 + 0.08 * t).toFixed(4),
    menace: +(0.79 + 0.1 * t).toFixed(4),
    melody: 1,
  };
}
