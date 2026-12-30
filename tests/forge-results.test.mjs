import test from 'node:test';
import assert from 'node:assert/strict';
import { resultFacts } from '../src/forge/results.js';
import { journeyEarnedGold, recordJourneyGold } from '../src/external/overswingJourney.js';
import { gameSession } from '../src/premium/showcase.js';

const gate = (finalScore, target = 100) => ({
  finalScore,
  target,
  snaps: 0,
  passed: finalScore >= target,
});
test('flames use the combined qualifying score before fees, including exact boundaries', () => {
  for (const [score, tier] of [
    [100, 1],
    [149, 1],
    [150, 2],
    [199, 2],
    [200, 3],
  ]) {
    const rows = [gate(100), { ...gate(score), summonFee: 30 }];
    const facts = resultFacts({ completedEncounters: rows });
    assert.equal(facts.tier, tier);
    assert.equal(facts.margin, score - 100);
    assert.equal(facts.fees, 30);
    assert.equal(facts.clean, 2);
  }
  assert.equal(resultFacts({ completedEncounters: [] }).tier, 0);
});
test('highlight a lost payout only on a real, unprotected snap', () => {
  const lastAction = { snap: true, lostPayout: 75 };
  const run = {
    completedEncounters: [gate(110), gate(92)],
    encounter: { engineState: { lastAction } },
  };
  assert.match(resultFacts(run).moment, /75/);
  lastAction.shielded = true;
  assert.match(resultFacts(run).moment, /Gate 2 ended 8 short/);
  assert.equal(resultFacts(run).cleared, 1);
  run.completedEncounters[1] = gate(130);
  Object.assign(lastAction, { type: 'bank', points: 36, multiplier: 4 });
  assert.match(resultFacts(run).moment, /36 gold at ×4/);
});
test('result previews are temporary and use the selected level’s gate targets', () => {
  for (const result of ['retry', 'won', 'lost']) {
    const session = gameSession('?showcase=30&result=' + result);
    assert.equal(session.temporary, true);
    assert.equal(session.run.phase, result === 'retry' ? 'retry_offer' : result);
    const last = session.run.completedEncounters.at(-1);
    assert.equal(last.target, session.run.encounter.effectiveTarget);
    assert.equal(last.passed, result === 'won');
  }
});

test('showcase victory totals include the actual gate rewards and boss bonus once', () => {
  for (let n = 1; n <= 30; n++) {
    const { run, progress, temporary } = gameSession('?showcase=' + n + '&result=won');
    const payout = run.completedEncounters.reduce((sum, gate) => sum + gate.coin, 0);
    assert.ok(temporary && payout > 0);
    assert.equal(!!run.bossGold, n % 5 === 0);
    const earned = payout + (run.bossGold || 0);
    assert.equal(journeyEarnedGold(run), earned);
    const credited = recordJourneyGold(progress, run);
    assert.equal(credited.lifetimeGold, progress.lifetimeGold + earned);
    assert.equal(recordJourneyGold(credited, run).lifetimeGold, credited.lifetimeGold);
  }
});
