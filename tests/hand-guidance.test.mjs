import test from 'node:test';
import assert from 'node:assert/strict';
import {newOverswing, overswingActions, stepOverswing} from '../src/external/engines.js';
import {curseView} from '../src/external/overswingCurses.js';
import {forecastHand, handGuidance, snapExample, snapRule} from '../src/forge/handGuidance.js';

function advice(state, rules = {}) {
  const view = curseView(state.deal, rules);
  const actions = overswingActions(state, rules);
  return handGuidance(state.deal, view, actions, forecastHand(state.deal, view, actions));
}

test('the first move offers both cards and Flip without forcing a draw', () => {
  const start = newOverswing({seed:11, initialHandSize:3, deckOverride:[9,17,20,3]});
  assert.equal(advice(start), 'PLAY A CARD OR FLIP');
  const right = stepOverswing(start, {type:'steer',index:0});
  assert.equal(right.deal.S, 10);
  assert.equal(advice(right), '» AT THE LIMIT «');
  assert.equal(advice(stepOverswing(right, {type:'steer',index:1})), 'BANK OR FLIP');
});

test('do not recommend an exhausted Flip, even when every card would Snap', () => {
  const start = newOverswing({seed:11, initialHandSize:2, deckOverride:[29,27]});
  assert.equal(advice(start), 'PLAY YOUR HAND');
  const left = stepOverswing(start, {type:'steer',index:0});
  assert.equal(advice(left), 'ALL CARDS SNAP');
});

test('a spent Flip allowance leaves Bank available even with cards in the deck', () => {
  const limits = {maxFlips:1};
  const start = newOverswing({seed:11, initialHandSize:2, deckOverride:[20,17,9,4]});
  const right = stepOverswing(start, {type:'flip'}, limits);
  const next = stepOverswing(right, {type:'steer',index:0}, limits);
  assert.ok(next.deal.pos < next.deal.deck.length);
  assert.equal(advice(next, limits), 'BANK NOW');
});

test('an escape hint never peeks at the deck or recommends a revealed Snap', () => {
  for (const next of [0,20]) {
    const start = newOverswing({seed:11, initialHandSize:2, deckOverride:[9,17,next]});
    const right = stepOverswing(start, {type:'steer',index:0});
    assert.equal(advice(right), 'TRY FLIP');
    right.deal.scoutNext = next;
    assert.equal(advice(right), next === 0 ? 'ALL CARDS SNAP' : 'TRY FLIP');
  }
});

test('respect the live asymmetric limits and keep quieter moves free of Flip prompts', () => {
  const actions = [{type:'steer', index:0}, {type:'flip'}];
  const view = curseView({curse:{id:'scale'}}, {});
  const prompt = S => {
    const deal = {S, plays:1, hand:[S < 0 ? 0 : 20]};
    return handGuidance(deal, view, actions, forecastHand(deal, view, actions));
  };
  assert.equal(prompt(-8), '» AT THE LIMIT «');
  assert.equal(prompt(12), '» AT THE LIMIT «');
  assert.equal(prompt(10), null);
});

test('only playable, unprotected moves past the limit get a fracture', () => {
  const state = newOverswing({seed:11, initialHandSize:4, deckOverride:[9,17,8,28]});
  const deal = {...state.deal,S:1};
  const view = curseView(deal, {});
  const actions = overswingActions(state);
  const risks = (legal, shield) => forecastHand(deal, view, legal, shield).map(c => c.danger);
  assert.deepEqual(risks(actions), [true,false,false,false]);
  assert.ok(!risks(actions, true).includes(true));
  assert.ok(!risks(actions.filter(a => a.index !== 0)).includes(true));
  deal.S = -1;
  assert.ok(!risks(actions).includes(true));
  deal.S = -2;
  assert.deepEqual(risks(actions), [false,false,false,true]);
});

test('a Queen only gets a warning when neither direction is safe', () => {
  const legal = [-1,1].map(direction => ({type:'steer', index:0, direction}));
  const risk = (S, curse) => {
    const deal = {S, hand:[44], curse};
    return forecastHand(deal, curseView(deal, {}), legal)[0].danger;
  };
  assert.equal(risk(0), true);
  assert.equal(risk(2), false);
  assert.equal(risk(-2), false);
  assert.equal(risk(0, {id:'scale'}), false);
  assert.equal(risk(-2, {id:'press', moves:6}), true);
});

test('the ghost uses the closest playable overrun and ignores safe or protected cards', () => {
  const deal = {S:7, hand:[11,5,3,9,26,2]};
  const view = curseView(deal, {});
  const legal = deal.hand.map((_,index) => ({type:'steer',index}));
  const example = (actions, shield) => snapExample(deal,view,forecastHand(deal,view,actions,shield));
  assert.deepEqual(example(legal), {index:2,card:3,from:7,to:11,limit:10,excess:1});
  assert.equal(example(legal.filter(a => a.index !== 2)).to, 13);
  assert.equal(example([legal[0],legal[5]]), null); // 9 and exactly 10
  assert.equal(example(legal,true), null);
  assert.equal(snapRule(view), 'Going past 10 on either side\nbreaks the chain. You lose your pot.');
});

test('the ghost and explanation follow a shrinking or asymmetric gate on either side', () => {
  const deal = {S:-5, hand:[33,32], curse:{id:'press',moves:6}};
  const legal = deal.hand.map((_,index) => ({type:'steer',index}));
  const example = view => snapExample(deal,view,forecastHand(deal,view,legal));
  const narrow = curseView(deal, {});
  assert.match(snapRule(narrow), /past 8 on either side/);
  assert.deepEqual(example(narrow), {index:0,card:33,from:-5,to:-9,limit:-8,excess:1});
  const scale = curseView({curse:{id:'scale'}}, {});
  assert.match(snapRule(scale), /past 8 left or 12 right/);
  assert.equal(example(scale).limit, -8);
  deal.S = 9;
  deal.hand = [2,3];
  assert.deepEqual(example(scale), {index:1,card:3,from:9,to:13,limit:12,excess:1});
});
