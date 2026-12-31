import test from 'node:test';
import assert from 'node:assert/strict';
import {label, overswingMultiplier, overswingPayout, overswingPot} from '../src/external/engines.js';
import {isValidJourney, journeyRules, stepJourney} from '../src/external/overswingJourney.js';
import {gameSession} from '../src/premium/showcase.js';

test('isolated Snap replay opens on the live 7-right decision with 18 points at risk', () => {
  const preview = gameSession('?showcase=2&snap=1');
  const {run, progress} = preview;
  assert.ok(preview.temporary && preview.showcase && isValidJourney(run));
  assert.equal(preview.view, 'journey');
  assert.ok(progress.seenScenes.includes('button:burn'));
  assert.ok(!progress.seenScenes.includes('lesson:snap'));

  const state = run.encounter.engineState;
  const d = state.deal;
  const hand = d.hand.map(id => label(id));
  assert.deepEqual(hand, ['2♦','6♥','4♥','10♥','7♠']);
  assert.deepEqual([d.S, overswingPot(d), overswingMultiplier(d), overswingPayout(state, journeyRules(run))],
    [7, 9, 2, 18]);

  const play = card => stepJourney(run, {
    type:'PLAY', action:{type:'steer', index:hand.indexOf(card)},
  }).encounter.engineState.lastAction;
  const safe = play('2♦');
  assert.deepEqual([safe.to, safe.snap], [9, false]);
  const risky = play('4♥');
  assert.deepEqual([risky.to, risky.snap, risky.lostPayout], [11, true, 18]);
});
