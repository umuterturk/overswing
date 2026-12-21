import { campaignLevel, campaignNextLevel } from '../src/external/overswingCampaign.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startOpening,
  levelPreview,
  stepJourney,
  journeyActions,
  restoreJourneyRun,
  journeyRules,
  starterOptions, resetJourneyAtLevel, recordJourneyGold, recordJourneyProgress,
} from '../src/external/overswingJourney.js';
import { overswingPayout } from '../src/external/engines.js';
const play = (r, type, index) => stepJourney(r, { type: 'PLAY', action: { type, index } });
const flips = (r, n) => Array.from({ length: n }).reduce((run) => play(run, 'flip'), r);
const bank = (r) => play(r, 'bank');
const next = (r) => stepJourney(r, { type: 'SKIP_RELIC' });
test('opening gates use the full deck, preserve progress and teach the reference decisions', () => {
  let r = startOpening(90);
  assert.deepEqual(journeyActions(r), [{ type: 'flip' }]);
  r = flips(r, 3);
  assert.equal(bank(r), r);
  assert.equal(r.encounter.engineState.deal.T, 0);
  assert.equal(r.encounter.engineState.deal.hand.length, 0);
  r = bank(flips(restoreJourneyRun(JSON.parse(JSON.stringify(r))), 1));
  assert.equal(r.phase, 'choosing_relic');
  assert.equal(r.completedEncounters[0].finalScore, 70);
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
  const start = boss(1);
  let r = start;
  for (let i = 0; i < 80 && r.phase === 'playing'; i++)
    r = stepJourney(r, { type: 'PLAY', action: journeyActions(r)[0] });
  assert.equal(r.phase, 'retry_offer');
  const retry = stepJourney(r, { type: 'REPLAY_GATE' });
  assert.deepEqual(retry, start);
});
test('a fresh player wins immediately and reloads without a card prompt', () => {
  let r = next(bank(flips(startOpening(74), 4)));
  r = next(bank(play(play(flips(r, 2), 'steer', 2), 'steer', 2)));
  r = bank(play(play(play(flips(r, 2), 'steer', 3), 'steer', 0), 'steer', 3));
  assert.equal(r.phase, 'won');
  assert.deepEqual(
    r.completedEncounters.map((e) => e.target),
    [60, 180, 450],
  );
  const claim = { type: 'CHOOSE_WILD', wildId: 'shuffle' };
  const won = stepJourney(restoreJourneyRun(JSON.parse(JSON.stringify(r))), claim);
  assert.equal(won.phase, 'won');
  assert.equal(stepJourney(won, claim), won);
  assert.equal(won.treasuryEvents.length, 3);
  const progress=recordJourneyProgress(levelPreview('?level=1').progress,won);
  assert.deepEqual(progress.ownedRoyalIds,[]);
  assert.equal(campaignNextLevel(progress.clearedChapterIds),2);
  assert.deepEqual(won.wildEvents,[]);
});

function boss(seed) {
  const second = flips(next(bank(flips(startOpening(seed), 4))), 2);
  assert.deepEqual(journeyActions(second), [{ type: 'steer', index: 2 }]);
  assert.equal(play(second, 'flip'), second);
  return next(bank(play(play(second, 'steer', 2), 'steer', 2)));
}

test('first BANK is the only move at 70, and either second crossing wins Gate 2', () => {
  const first = flips(startOpening(7), 4);
  assert.equal(overswingPayout(first.encounter.engineState, journeyRules(first)), 70);
  assert.deepEqual(journeyActions(first), [{ type: 'bank' }]);
  assert.equal(play(first, 'flip'), first);
  const second = flips(next(bank(first)), 2);
  assert.equal(play(second, 'steer', 1), second);
  const choice = play(second, 'steer', 2);
  assert.equal(overswingPayout(choice.encounter.engineState, journeyRules(choice)), 144);
  assert.deepEqual(
    journeyActions(choice).map((a) => a.index),
    [0, 2],
  );
  for (const i of [0, 2]) {
    const ready = play(choice, 'steer', i);
    assert.deepEqual(journeyActions(ready), [{ type: 'bank' }]);
    assert.equal(bank(ready).phase, 'choosing_relic');
  }
});

test('boss gives eight flips and can finish from the hand without dead ends', () => {
  for (let seed = 1; seed <= 64; seed++) {
    let r = flips(boss(seed), 8);
    assert.equal(play(r, 'flip'), r);
    for (let i = 0; i < 50 && r.phase === 'playing'; i++) {
      const actions = journeyActions(r);
      assert.ok(actions.length);
      const action = actions.find((a) => a.type === 'bank') || actions[0];
      r = stepJourney(r, { type: 'PLAY', action });
    }
    assert.ok(['won', 'retry_offer'].includes(r.phase));
  }
});

test('level links isolate a fresh campaign and unlock only the intended levels', () => {
  for (const search of ['', '?level=0', '?level=13', '?level=2.5', '?level=3abc', '?level='])
    assert.equal(levelPreview(search), null);
  assert.deepEqual(levelPreview('?level=1'), levelPreview('?opening=1'));
  assert.equal(levelPreview('?level=1').run, null);
  for (let level = 2; level <= 12; level++) {
    const { progress, run } = levelPreview('?level=' + level, 123);
    assert.equal(run.levelNumber, level);
    assert.equal(run.encounterIndex, 0);
    assert.equal(run.phase, 'choosing_relic');
    assert.equal(run.wildRewardAvailable, [3,4,5,7,8,10,11].includes(level));
    assert.equal(progress.wins, level - 1);
    assert.equal(progress.ownedRoyalIds.length, Number(level > 5) + Number(level > 8) + Number(level > 11));
    assert.equal(progress.lifetimeGold, run.goldStart);
    assert.ok(progress.lifetimeGold > 0);
    assert.ok(!progress.clearedChapterIds.includes(campaignLevel(level).id));
    assert.equal(campaignNextLevel(progress.clearedChapterIds), level);
  }
});

import { countFrame, steeringStep } from '../src/forge/lesson.js';

test('Gate 2 introduces the hand, then Swing, then a second independent crossing', () => {
  let r = next(bank(flips(startOpening(21), 4)));
  assert.equal(steeringStep(r), 'flip');
  r = flips(r, 1);
  assert.equal(steeringStep(r), 'flip');
  r = flips(r, 1);
  assert.equal(steeringStep(r), 'hand');
  assert.equal(overswingPayout(r.encounter.engineState, journeyRules(r)), 21);
  r = play(r, 'steer', 2);
  assert.equal(steeringStep(r), 'swing');
  const restored = restoreJourneyRun(JSON.parse(JSON.stringify(r)));
  assert.equal(steeringStep(restored), 'swing');
  const d = restored.encounter.engineState.deal;
  assert.equal(d.W + 1, 3);
  assert.equal(d.flipFactor, 3);
  assert.equal(overswingPayout(restored.encounter.engineState, journeyRules(restored)), 144);
  r = play(r, 'steer', 2);
  assert.equal(steeringStep(r), 'practice');
  assert.equal(steeringStep(bank(r)), 'banked');
  assert.equal(steeringStep(next(bank(r))), null);
});

test('score counters use exact monotonic integers from a delayed start through interrupted gains', () => {
  for (const [a, b] of [
    [1, 2],
    [7, 16],
    [3, 9],
    [21, 144],
    [144, 228],
    [990, 3102],
  ]) {
    const steps = Array.from({ length: 33 }, (_, n) => countFrame(a, b, (n - 1) / 30));
    assert.equal(steps[0], a);
    assert.equal(steps.at(-1), b);
    assert.ok(steps.every((x, i) => Number.isInteger(x) && (!i || x >= steps[i - 1]) && x <= b));
    assert.equal(countFrame(steps[12], b + 50, 1), b + 50);
  }
});

test('a single new Wild is taught at each start, claims survive reloads and restarts',()=>{
  for(const [level,expected] of [[3,'shield'],[4,'shuffle'],[5,'polarity'],[7,'shield']]){
    const {run,progress}=levelPreview('?level='+level,80);
    if(level<6)assert.deepEqual(starterOptions(level),[expected]);
    else assert.equal(starterOptions(level).length,3);
    assert.equal(next(run),run);
    assert.equal(stepJourney(run,{type:'CHOOSE_WILD',wildId:'bad'}),run);
    const claim={type:'CHOOSE_WILD',wildId:expected};
    const taken=restoreJourneyRun(JSON.parse(JSON.stringify(stepJourney(run,claim))),progress);
    assert.equal(stepJourney(taken,claim),taken);
    assert.equal(next(taken).phase,'playing');
    const updated=recordJourneyGold(progress,taken);
    assert.equal(updated.wildInventory[expected],progress.wildInventory[expected]+1);
    assert.equal(recordJourneyGold(updated,taken),updated);
    const replay=resetJourneyAtLevel(updated,taken,level,88);
    assert.equal(replay.run.wildRewardAvailable,false);
    assert.equal(replay.progress.lifetimeGold,progress.lifetimeGold);
  }
});
