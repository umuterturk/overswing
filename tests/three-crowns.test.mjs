import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bestCrownLine, crownActions, crownBest, crownOfDay, crownScore, crowns, playCrown, startCrown,
} from '../src/premium/threeCrowns.js';
import { isValidJourney, journeyGoldBalance } from '../src/external/overswingJourney.js';

const bank = { type: 'bank' };
const summon = { type: 'summon' };
const steer = index => ({ type: 'steer', index });

test('Three Crowns rotates at midnight UTC and stores a separate record for each hand', () => {
  const day = Date.UTC(2026, 11, 23);
  const index = crownOfDay(day);
  assert.equal(crownOfDay(day + 86399999), index);
  assert.equal(crownOfDay(day + 86400000), (index + 1) % crowns.length);
  assert.equal(crownOfDay(day + 3 * 86400000), index);

  const data = new Map([['dailyBest', '999']]);
  const store = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  assert.equal(crownBest(0, 0, store), 0);
  assert.equal(crownBest(0, 811, store), 811);
  assert.equal(crownBest(0, 2030, store), 2030);
  assert.equal(crownBest(0, 811, store), 2030);
  assert.equal(crownBest(1, 0, store), 0);
  assert.equal(data.get('dailyBest'), '999');
  assert.equal(data.size, 2);
  assert.equal(crownBest(1, 3488, { getItem() { throw Error('blocked'); } }), 3488);
});

test('the same cards and King have two outcomes, and undo never mutates a previous move', () => {
  const initial = startCrown(0);
  const before = structuredClone(initial);
  const early = [summon, steer(3), steer(1), bank].reduce(playCrown, initial);
  const late = [steer(3), steer(1), summon, bank].reduce(playCrown, initial);
  assert.equal(early.result, 'short');
  assert.equal(late.result, 'win');
  assert.equal(crownScore(early), 811);
  assert.equal(crownScore(late), 2030);
  assert.deepEqual(initial, before);
  assert.equal(playCrown(initial, { type: 'flip' }), initial);
  assert.equal(playCrown(initial, steer(99)), initial);
  assert.equal(playCrown(early, bank), early);
});

test('all 202 decision states settle the exact preview, including the King-as-card solution', () => {
  let visited = 0;
  function check(state) {
    visited++;
    assert.ok(isValidJourney(state.run));
    assert.equal(state.run.campaign, false);
    assert.equal(journeyGoldBalance(state.run), 0);
    const legal = crownActions(state);
    if (state.result) {
      assert.equal(state.result, 'snap');
      assert.deepEqual(legal, []);
      return 0;
    }
    if (state.moves.length === 3) assert.deepEqual(legal, [bank]);
    const settled = playCrown(state, bank);
    assert.equal(crownScore(settled), crownScore(state));
    assert.deepEqual(crownActions(settled), []);
    let wins = Number(settled.result === 'win');
    for (const action of legal) {
      if (action.type !== 'bank') wins += check(playCrown(state, action));
    }
    return wins;
  }
  for (const [i, expected] of [2030, 3488, 1427].entries()) {
    const state = startCrown(i);
    assert.equal(crownScore(state), [194, 272, 385][i]);
    assert.equal(check(state), [3, 14, 1][i]);
    const solution = bestCrownLine(state);
    assert.equal(solution.score, expected);
    const won = solution.actions.reduce(playCrown, state);
    assert.equal(won.result, 'win');
    assert.equal(crownScore(won), expected);
    assert.equal(won.run.encounter.effectiveTarget, [1362, 1560, 1390][i]);
    if (i === 2) assert.deepEqual(solution.actions, [summon, steer(4), steer(3), bank]);
  }
  assert.equal(visited, 202);
});
