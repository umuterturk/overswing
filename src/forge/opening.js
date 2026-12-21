import { newOverswing } from '../external/engines.js';

// Ordinary card IDs, hand first. Keep the seeded order of every other draw.
const gates = [
  { target: 60, hand: [], draws: [2, 11, 3, 24, 32] },
  { target: 180, hand: [14, 31, 28, 12], draws: [2, 13] },
  { target: 450, hand: [29, 14, 33, 6, 25, 38], draws: [2, 26, 9] },
];

export function openingDeal(encounter, index) {
  const { target, hand, draws } = gates[index];
  const { seed, deal } = encounter.engineState;
  const prefix = [...hand, ...draws];
  const deckOverride = [...prefix, ...deal.deck.filter((id) => !prefix.includes(id))];
  const engineState = newOverswing({ seed, deckOverride, initialHandSize: hand.length || 2 });
  // No reserve or refills in the flip-only lesson.
  if (!hand.length) Object.assign(engineState.deal, { hand: [], handCap: 0, pos: 0 });
  return { ...encounter, engineState, effectiveTarget: target, snapCount: 0 };
}

export function openingRules(index) {
  return {
    enableSwingFactor: index > 0,
    enableJackpotFactor: index === 2,
    enableResonance: index === 2,
    bankCapacityLoss: index === 2 ? 1 : 0,
  };
}
