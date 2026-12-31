// Independent expectations for V7.1. Exercise actual moves with five policies;
// do not import the game schedule, preview helpers or animation components.
import assert from 'node:assert/strict';
import { seeded } from '../src/external/engines.js';
import {
  startJourney,
  stepJourney,
  journeyRules,
  journeyActions,
} from '../src/external/overswingJourney.js';
import { strategyCommand, styles } from './strategies.mjs';

const hand = { 2: 7, 6: 6, 12: 6, 16: 7, 22: 6, 27: 6 };
const limits = { 3: 9, 7: 8, 9: 7, 13: 8, 18: 7, 21: 9, 24: 8, 28: 7 };
const caps = { 4: 18, 8: 14, 14: 14, 19: 13, 23: 12, 29: 12 };
const taxes = { 11: 10, 17: 15, 26: 10 };
const bosses = { 5: 'four', 10: 'press', 15: 'bell', 20: 'hunger', 25: 'chains', 30: 'clock' };
const result = {
  gates: 0,
  moves: 0,
  banks: 0,
  losses: 0,
  discards: 0,
  saved: 0,
  minimum: 0,
  taxes: 0,
  bells: 0,
};
for (let level = 2; level <= 30; level++)
  for (let gate = 0; gate < 3; gate++)
    for (const style of styles)
      for (let index = 0; index < 4; index++) {
        const seed = 72900 + 100 * level + gate * 10 + index;
        let run = startJourney(seed, 5000, level, [], {
          campaign: true,
          scoringVersion: 1,
          balance71: true,
          heroId: 'warden',
        });
        run = stepJourney({ ...run, phase: 'choosing_relic', shopForGate: gate }, { type: 'SKIP_RELIC' });
        if (index === 1 && level >= 3)
          run = { ...run, relicIds: ['vault_seal'], purchasedRelicIds: ['vault_seal'] };
        const r = journeyRules(run),
          boss = gate === 2 ? bosses[level] : undefined;
        assert.equal(run.phase, 'playing');
        assert.equal(
          run.encounter.engineState.deal.handCap,
          (hand[level] ?? 8) - (boss === 'chains' ? 2 : 0),
        );
        assert.equal(run.encounter.engineState.deal.curse?.id, boss);
        assert.equal(r.snapLimit ?? 10, limits[level] ?? 10);
        assert.equal(r.bankTax ?? 0, taxes[level] ?? 0);
        assert.equal(r.maxFlips ?? null, caps[level] ?? null);
        result.gates++;
        const random = seeded(seed);
        for (let n = 0; n < 110 && run.phase === 'playing'; n++) {
          const d = run.encounter.engineState.deal;
          const legal = journeyActions(run);
          if (!legal.length || d.T >= run.encounter.effectiveTarget) break;
          if (d.flips >= caps[level]) assert(!legal.some((x) => x.type === 'flip'));
          const command = strategyCommand(run, style, random, false);
          if (!command?.action) break;
          const next = stepJourney(run, command);
          assert.notEqual(next, run);
          const { lastAction: a, deal: z } = next.encounter.engineState;
          assert(z.hand.length <= z.handCap);
          if (a.type === 'bank') {
            result.banks++;
            const protectedSlot =
              journeyRules(run).wardenGuard || (index === 1 && level >= 3 && d.bankCount === 0);
            const expected = Math.max(2, d.handCap - Number(!protectedSlot));
            assert.equal(z.handCap, expected);
            assert.equal(a.oldCap, d.handCap);
            assert.equal(a.newCap, expected);
            assert.equal(a.dropped != null, d.hand.length > expected);
            assert.equal(a.taxPaid, Math.ceil((a.gross * (taxes[level] || 0)) / 100));
            if (a.taxPaid) result.taxes++;
            if (a.dropped != null) result.discards++;
            if (d.handCap > expected) result.losses++;
            else if (d.handCap === 2) result.minimum++;
            else result.saved++;
          }
          if (boss === 'bell' && a.type === 'flip' && d.bellCount === 2) {
            // The bell clears existing bonuses before scoring this card.
            const safe = !a.snap && !a.zeroBreak;
            assert.deepEqual(
              [z.bellCount, z.flipFactor, z.jackpotFactor],
              [0, safe && !a.swung ? 2 : 1, safe && a.swung ? 2 : 1],
            );
            result.bells++;
          }
          result.moves++;
          run = next;
        }
      }
for (const count of Object.values(result)) assert(count > 0);
console.log(result);
