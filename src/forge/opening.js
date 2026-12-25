import { newOverswing, overswingPayout, applySwing, signed } from '../external/engines.js';

// Ordinary card IDs, hand first. Keep the seeded order of every other draw.
const gates = [
  { target: 60, hand: [4, 29, 15], draws: [12, 3, 32] },
  { target: 100, hand: [4, 26], draws: [20, 21, 31, 22, 6] },
  { target: 450, hand: [29, 14, 33, 6, 25, 18], draws: [2, 26, 21, 37] },
];

export function openingDeal(encounter, index) {
  const { target, hand, draws } = gates[index];
  const { seed, deal } = encounter.engineState;
  const prefix = [...hand, ...draws];
  const deckOverride = [...prefix, ...deal.deck.filter((id) => !prefix.includes(id))];
  const engineState = newOverswing({ seed, deckOverride, initialHandSize: hand.length });
  return { ...encounter, guided: true, engineState, effectiveTarget: target, snapCount: 0 };
}

export function openingRules(index) {
  return {
    maxFlips: index === 2 ? 8 : null,
    enableHandRefill: index === 2,
    enableSwingFactor: true,
    enableJackpotFactor: index === 2,
    enableResonance: index === 2,
    bankCapacityLoss: index === 2 ? 1 : 0,
  };
}

// Limit the boss opener to two draws. The crossing earns Jackpot, then all
// ordinary moves are available, including early banking and extra play.
export function openingActions(run, actions) {
  const { encounterIndex: index, encounter } = run;
  if (!encounter.guided) return actions;
  const { engineState: s, effectiveTarget } = encounter;
  const d = s.deal;
  if (d.T >= effectiveTarget) return actions;
  if (index === 2) return d.flips < 2 && d.plays === d.flips && !d.bankCount
    ? actions.filter(a => a.type === 'flip') : actions;
  const ready = d.T + overswingPayout(s, openingRules(index)) >= effectiveTarget;
  const allowed = actions.filter((a) => {
    if (ready) return a.type === 'bank';
    // Start positive, then cross zero with each remaining card.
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
