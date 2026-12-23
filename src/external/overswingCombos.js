import {builds} from '../premium/builds.js';
import {LAST_FLAME_RELICS} from './overswingJourneyContent.js';
import {royalRank} from './overswingRoyals.js';

// Only newly prepared campaign fights opt in. Resuming an old run must keep
// its score, gate goals and wallet on the same rules through the final gate.
export const comboLevel = run => run.scoringVersion === 1 && run.campaign &&
  run.mode === 'campaign' && run.levelNumber >= 6 ? run.levelNumber : 0;

const ramp = level => Math.min(1, Math.max(0, (level - 5) / 10));
export const qualifyingBank = 60;
const familyBonus = {
  berserker: .85, duelist: .15, treasurer: .60,
  necromancer: .75, royalist: .20, alchemist: .60,
};

export const familyFactor = (level, family) => 1 + ramp(level) * familyBonus[family];

// Scales encounter pressure, never the score itself or any gold price.
export function goalFactor(level, gate) {
  if (!level) return 1;
  if (level === 30) return [1.26, 1.45, 1.83][gate];
  const late = Math.max(0, (level - 15) / 15);
  const middle = Math.max(0, Math.min((level - 10) / 4, 1, (30 - level) / 5));
  const high = [13,16,17,20,21,23,25,27,28].includes(level);
  const boss = high ? .38 : level === 24 ? .03 : .20;
  return 1 + ramp(level) * [.24,.47,.65][gate] + late * [.04,.08,.23][gate]
    + middle * [.07,.10,boss][gate];
}

// Track actual moves on the copied deal, including safe crossings by FLIP.
// J's preview can outlive the pot. An intervening FLIP consumes it.
export function advanceCombo(before, deal, action) {
  const p = before.chain || {};
  if (action.type === 'bank') {
    deal.solids = (before.solids || 0) + Number(action.plain >= qualifyingBank);
    deal.chain = {scouting: p.scouting};
    return;
  }
  const flip = action.type === 'flip';
  if (!flip && action.type !== 'steer') return;
  if (action.snap) {
    if (!action.shielded) deal.chain = {recovery: true, scouting: !flip && p.scouting};
    else if (flip) deal.chain = {...p, scouting: false};
    return;
  }
  const rank = royalRank(action.card);
  deal.chain = {
    ...p,
    flips: (p.flips || 0) + Number(flip),
    swings: (p.swings || 0) + Number(action.swung),
    scout: p.scout || (flip && p.scouting && before.scoutNext === action.card),
    scouting: !flip && (p.scouting || rank === 'J'),
    queen: p.queen || (rank === 'Q' && action.swung),
    returned: p.returned || (p.queen && action.swung),
    zero: p.zero || action.zeroBreak,
    match: p.match || action.resonanceGained > 0,
  };
}

export function comboQuote(deal, rules, crown, plain) {
  if(rules.balance71){
    const extra=deal.bankCount%3===2&&rules.relicIds.includes('golden_idol')?400:0;
    return {plain,amp:1,extra,hits:extra?['golden_idol']:[],gain:plain+extra};
  }
  const {comboLevel: level, gate, relicIds: ids} = rules;
  const p = deal.chain || {};
  const count = deal.solids || 0;
  const solid = plain >= qualifyingBank;
  const ready = {
    berserker: p.flips >= 2,
    duelist: p.swings >= 2,
    treasurer: count >= 1 && solid,
    necromancer: p.recovery && (p.swings || p.flips >= 2),
    royalist: p.scout || p.queen || crown,
    alchemist: p.zero || p.match,
  };
  const families = new Set((ids||[]).map(id => LAST_FLAME_RELICS[id].archetype));
  const hits = [];
  let amp = 1, extra = 0;
  function boost(id, factor) {
    amp *= factor;
    hits.push(id);
  }
  for (const family of families) if (ready[family]) boost(family, familyFactor(level, family));
  const active = hits.length > 0;
  if (p.scout) boost('Jack', 1 + ramp(level) * .50);
  if (p.returned) boost('Queen', 1 + ramp(level) * .25);
  if (crown === 100) boost('King', 1 + ramp(level) * .25);
  if (active && builds.some(b => b.ids.every(id => ids.includes(id)))) boost('trio', 1 + ramp(level) * .50);

  // These awards are flat and require a real deposit before bonuses. There
  // is no extra multiplier on them, even with a completed Codex build.
  if (level >= 12 && solid && count % 3 === 2) {
    extra = families.has('treasurer') ? 450 : 250;
    if (level >= 24 && gate === 2) extra += level === 30 ? 300 : 100;
    hits.push('third');
  }
  if (level >= 24 && solid && ready.berserker && families.has('berserker')) {
    extra += gate === 2 ? (level === 30 ? 260 : 120) : 90;
    hits.push('forge');
  }
  // Correct binary noise at exact halves such as 50 × 1.15. Round once,
  // after all multipliers, then add the unmultiplied seal/forge award.
  const product = plain * amp;
  return {plain, amp, extra, hits, gain: Math.round(product + product * Number.EPSILON * 8) + extra};
}
