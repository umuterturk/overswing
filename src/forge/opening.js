import { targets } from '../external/campaignBalance.js';
import { newOverswing, overswingPayout, applySwing, signed } from '../external/engines.js';

// Ordinary card IDs, hand first. Keep the seeded order of every other draw.
const gates = [
  // Both orders reach 8 left, then 3 left. The red four crosses to 1 right
  // (12 or 20 points). The black four swings back for ×3 (30 or 42).
  { hand: [25, 31], draws: [2, 11, 3, 23] },
  // Either red ace starts the pot. Two safe same-side Flips (3, 4)
  // bring it to 4 × 2 and then 8 × 3, exactly the goal.
  { hand: [25, 0, 10, 31], draws: [2, 13] },
  // Jackpot leaves 80 points at 4 left. Either red crosses for the win.
  { hand: [6, 23, 15, 34], draws: [2, 26, 21, 37] },
];

export const openingGoal = index => index === 2 ? 100 : targets[1][index];

export function openingDeal(encounter, index) {
  const { hand, draws } = gates[index];
  const { seed, deal } = encounter.engineState;
  const prefix = [...hand, ...draws];
  const deckOverride = [...prefix, ...deal.deck.filter((id) => !prefix.includes(id))];
  const engineState = newOverswing({ seed, deckOverride, initialHandSize: hand.length });
  // The whole six-slot tray is open, but the first lesson deals in pairs.
  // Save the lesson format so previous three- and five-play deals keep
  // their original choices, target and refill behavior.
  const pairedOpening = index === 0;
  if (pairedOpening) Object.assign(engineState.deal, { handCap: 6, startingCapacity: 6 });
  return { ...encounter, guided: true, pairedOpening, returnSwing: pairedOpening,
    twoFlipOpening: index === 1, engineState, effectiveTarget: openingGoal(index), snapCount: 0 };
}

export function openingRules(index, encounter) {
  const pairs = index === 0 && encounter?.pairedOpening && encounter.engineState.deal.pos < 6;
  // Two-ace saves from the earlier lesson must keep their original draw order.
  const fullHand = encounter?.twoFlipOpening && encounter.engineState.deal.startingCapacity > 2;
  return {
    maxFlips: index === 2 ? 8 : null,
    enableHandRefill: index === 2 || !!pairs || !!fullHand,
    ...(pairs ? { handRefillSize: 2 } : {}),
    enableSwingFactor: true,
    enableJackpotFactor: index === 2,
    enableResonance: index === 2,
    bankCapacityLoss: index === 2 ? 1 : 0,
  };
}

export function openingActions(run, actions) {
  const { encounterIndex: index, encounter } = run;
  if (!encounter.guided) return actions;
  const { engineState: s, effectiveTarget } = encounter;
  const d = s.deal;
  if (d.T >= effectiveTarget) return [];
  if (d.T + overswingPayout(s, openingRules(index, encounter)) >= effectiveTarget)
    return actions.filter(a => a.type === 'bank');
  if (index === 2) {
    if (!d.bankCount && d.plays === d.flips) {
      if (d.flips < 2) return actions.filter(a => a.type === 'flip');
      if (d.flips === 2 && d.jackpotFactor > 1) {
        const crosses = actions.filter(a => a.type === 'steer' && applySwing(d.S,d.W,signed(d.hand[a.index])).swung);
        if (crosses.length) return crosses;
      }
    }
    return actions;
  }
  const allowed = actions.filter((a) => {
    if (encounter.pairedOpening && d.hand.length) {
      if (a.type !== 'steer') return false;
      // Reserve the black four for the return crossing.
      return !encounter.returnSwing || d.plays < 4 || applySwing(d.S,d.W,signed(d.hand[a.index])).swung;
    }
    if (encounter.twoFlipOpening) {
      // The aces teach movement. The other cards stay in hand during both Flips.
      if (d.plays < 2) return a.type === 'steer' && signed(d.hand[a.index]) === 1;
      return a.type === 'flip';
    }
    // Earlier saved lessons start right and then cross zero.
    if (d.hand.length && !d.flips && d.startingCapacity <= 3) {
      if (a.type !== 'steer') return false;
      const value = signed(d.hand[a.index]);
      return d.S === 0 ? value > 0 : applySwing(d.S, d.W, value).swung;
    }
    if (!d.hand.length || !index || d.flips < 2) return a.type === 'flip';
    // In-progress saves from the previous four-card lesson.
    return a.type === 'steer' && applySwing(d.S, d.W, signed(d.hand[a.index])).swung;
  });
  return allowed.length ? allowed : actions;
}
