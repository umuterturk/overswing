import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startOpening,
  stepJourney,
  journeyActions,
  restoreJourneyRun,
  journeyRules,
} from '../src/external/overswingJourney.js';
import { overswingPayout } from '../src/external/engines.js';
const play = (r, type, index) => stepJourney(r, { type: 'PLAY', action: { type, index } });
const flips = (r, n) => Array.from({ length: n }).reduce((run) => play(run, 'flip'), r);
const bank = (r) => play(r, 'bank');
const next = (r) => stepJourney(r, { type: 'SKIP_RELIC' });
test('opening gates use the full deck, preserve progress and teach the reference decisions', () => {
  let r = startOpening(90);
  assert.deepEqual(journeyActions(r), [{ type: 'flip' }]);
  r = bank(flips(r, 3));
  assert.equal(r.encounter.engineState.deal.T, 36);
  assert.equal(r.encounter.engineState.deal.hand.length, 0);
  r = bank(flips(restoreJourneyRun(JSON.parse(JSON.stringify(r))), 2));
  assert.equal(r.phase, 'choosing_relic');
  assert.equal(r.completedEncounters[0].finalScore, 60);
  r = flips(next(r), 2);
  assert.equal(r.encounter.engineState.deal.S, 7);
  r = play(r, 'steer', 2);
  assert.equal(r.encounter.engineState.deal.S, -2);
  r = play(r, 'steer', 2);
  assert.equal(overswingPayout(r.encounter.engineState, journeyRules(r)), 228);
  r = bank(r);
  assert.equal(r.phase, 'choosing_relic');
  r = flips(next(r), 2);
  assert.equal(r.encounterIndex, 2);
  assert.equal(overswingPayout(r.encounter.engineState, journeyRules(r)), 80);
  r = play(r, 'steer', 1);
  r = play(r, 'steer', 2);
  for (const id of r.encounter.engineState.deal.deck) assert.ok(id >= 0 && id < 40);
  assert.equal(new Set(r.encounter.engineState.deal.deck).size, 40);
  r = bank(r);
  assert.equal(r.encounter.engineState.deal.handCap, 5);
});
test('a failed lesson offers the same deal again without a fee', () => {
  const start = startOpening(1);
  let r = start;
  for (let i = 0; i < 45 && r.phase === 'playing'; i++) r = play(r, journeyActions(r)[0].type);
  assert.equal(r.phase, 'retry_offer');
  const retry = stepJourney(r, { type: 'REPLAY_GATE' });
  assert.deepEqual(retry, start);
});
test('a fresh player can win, reload and receive the campaign reward only once', () => {
  let r = next(bank(flips(bank(flips(startOpening(74), 3)), 2)));
  r = next(bank(play(play(flips(r, 2), 'steer', 2), 'steer', 2)));
  r = bank(play(play(flips(r, 3), 'steer', 5), 'steer', 3));
  assert.equal(r.phase, 'choosing_wild');
  assert.deepEqual(
    r.completedEncounters.map((e) => e.target),
    [60, 180, 450],
  );
  const claim = { type: 'CHOOSE_WILD', wildId: 'shuffle' };
  const won = stepJourney(restoreJourneyRun(JSON.parse(JSON.stringify(r))), claim);
  assert.equal(won.phase, 'won');
  assert.equal(stepJourney(won, claim), won);
  assert.equal(won.treasuryEvents.length, 3);
});
