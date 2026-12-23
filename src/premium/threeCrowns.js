import { newOverswing, overswingPayout } from '../external/engines.js';
import { curseDeal } from '../external/overswingCurses.js';
import { ROYAL_NAMES, royalCardsForLoadout, royalRank } from '../external/overswingRoyals.js';
import {
  TACTIC_FEES, canFinishGate, journeyActions, journeyRules, journeySeed, startJourney, stepJourney,
} from '../external/overswingJourney.js';

// Three actual boss openings. Replay only the setup, so the live engine owns
// everything from the first crossing through the final BANK. The starting
// targets are pinned to the original encounters, independent of campaign tuning.
const flip = { type: 'flip' };
const summon = { type: 'summon' };
const steer = (index, direction) => ({ type: 'steer', index, direction });
export const crowns = [
  {
    seed: 10259560, level: 28, hand: 6, target: 1362, curse: 'crown', heroId: 'oracle',
    relics: ['herald', 'jacks_lantern', 'executioners_rhythm'],
    setup: [flip, steer(0), summon, steer(5, -1)],
  },
  {
    seed: 10218400, level: 20, hand: 7, target: 1620, curse: 'crown', heroId: 'warden',
    relics: ['steady_hand', 'executioners_rhythm', 'twin_blades'],
    setup: [flip, steer(0), summon, steer(2), summon, steer(5, 1)],
  },
  {
    seed: 10833320, level: 16, hand: 6, target: 1550, curse: 'chains', heroId: 'oracle',
    relics: ['queens_gambit', 'herald', 'royal_bloodline'],
    setup: [flip, { type: 'USE_WILD', wildId: 'shuffle' }, steer(3), summon, summon, steer(4, -1)],
  },
];

export const crownOfDay = (time = Date.now()) => Math.floor(time / 86400000) % crowns.length;

export function startCrown(index, time = Date.now()) {
  const { seed, level, hand, target, curse, heroId, relics, setup } = crowns[index];
  // Fund only the scripted setup. The playable puzzle still starts at zero.
  const setupGold = setup.reduce((sum,a)=>sum+(a.type==='USE_WILD'?TACTIC_FEES[a.wildId]:0),0);
  const trial = startJourney(seed, setupGold, level, ROYAL_NAMES, {
    mode: 'daily', heroId, wildInventory: { shuffle: 1 },
  });
  const engineState = curseDeal(newOverswing({
    seed: journeySeed(seed, 2, 'deck'), initialHandSize: hand,
    royals: royalCardsForLoadout(ROYAL_NAMES, trial.royalSeed),
  }), { id: curse });
  let run = {
    ...trial, dailyDate: new Date(time).toISOString().slice(0, 10),
    encounterIndex: 2, relicIds: relics.slice(),
    encounter: {
      encounterId: 'ember_keeper', effectiveTarget: target, engineState,
      snapCount: 0, recoveryTier: 0, relicUses: {},
    },
  };
  for (const action of setup) {
    run = stepJourney(run, action.type === 'USE_WILD' ? action : { type: 'PLAY', action });
  }
  return { index, run, moves: [], result: null };
}

// The only moves in this challenge are hand plays and summoning the King.
// A successful or unsuccessful BANK finishes the attempt, even before move 3.
export function crownActions({ run, moves, result }) {
  if (result) return [];
  const next = run.encounter.engineState.deal.royalQueue[0];
  return journeyActions(run).filter(a => a.type === 'bank' ||
    (moves.length < 3 && (a.type === 'steer' || (a.type === 'summon' && royalRank(next) === 'K'))));
}

export function playCrown(state, choice) {
  const action = crownActions(state).find(a => a.type === choice.type &&
    a.index === choice.index && a.direction === choice.direction);
  if (!action) return state;
  const run = stepJourney(state.run, { type: 'PLAY', action });
  const event = run.encounter.engineState.lastAction;
  const bank = action.type === 'bank';
  const moves = bank ? state.moves : [...state.moves, event];
  const result = event.snap ? 'snap' : bank ? (canFinishGate(run) ? 'win' : 'short') : null;
  return { ...state, run, moves, result };
}

export function crownScore({ run, result }) {
  const state = run.encounter.engineState;
  return result ? state.deal.T : overswingPayout(state, journeyRules(run));
}

// Search the short visible decision tree only, never inspect the draw pile.
export function bestCrownLine(state) {
  if (state.result) return { score: state.result === 'win' ? crownScore(state) : 0, actions: [] };
  let best = { score: 0, actions: [] };
  for (const action of crownActions(state)) {
    const next = bestCrownLine(playCrown(state, action));
    if (next.score > best.score) best = { score: next.score, actions: [action, ...next.actions] };
  }
  return best;
}

// Keep one personal best per deal. No campaign balance, inventory or daily
// trial record is ever read or written here.
export function crownBest(index, score = 0, storage) {
  const key = 'overswing.three-crowns.v1.' + crowns[index].seed;
  try {
    const store = storage ?? globalThis.localStorage;
    const saved = Number(store.getItem(key));
    const best = Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
    if (score <= best) return best;
    store.setItem(key, String(score));
  } catch {
    // A blocked or full store must not stop a game in progress.
  }
  return score;
}
