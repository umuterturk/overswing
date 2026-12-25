import { newOverswing, overswingPayout, applySwing, signed } from '../external/engines.js';

// Ordinary card IDs, hand first. Keep the seeded order of every other draw.
const gates = [
  { target: 60, hand: [2, 25, 14], draws: [12, 3, 32] },
  { target: 180, hand: [14, 31, 28, 12], draws: [2, 13] },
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
    enableHandRefill: index > 0,
    enableSwingFactor: index > 0,
    enableJackpotFactor: index === 2,
    enableResonance: index === 2,
    bankCapacityLoss: index === 2 ? 1 : 0,
  };
}

// Restrict only the two teaching deals. Never strand a resumed legacy deal.
export function openingActions(run, actions) {
  const { encounterIndex: index, encounter } = run;
  if (!encounter.guided || index > 1) return actions;
  const { engineState: s, effectiveTarget } = encounter;
  const d = s.deal;
  if (d.T >= effectiveTarget) return actions;
  const ready = d.T + overswingPayout(s, openingRules(index)) >= effectiveTarget;
  const allowed = actions.filter((a) => {
    if (ready) return a.type === 'bank';
    // Either red opener, then two real crossings. Both orders finish at +2.
    if (!index && d.hand.length && !d.flips) {
      if (a.type !== 'steer') return false;
      const value = signed(d.hand[a.index]);
      return d.S === 0 ? value > 0 : applySwing(d.S, d.W, value).swung;
    }
    if (!index || d.flips < 2) return a.type === 'flip';
    return a.type === 'steer' && applySwing(d.S, d.W, signed(d.hand[a.index])).swung;
  });
  return allowed.length ? allowed : actions;
}
