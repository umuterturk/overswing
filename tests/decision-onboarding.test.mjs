import test from 'node:test';
import assert from 'node:assert/strict';
import {startOpening, journeyActions, journeyRules, stepJourney, restoreJourneyRun} from '../src/external/overswingJourney.js';
import {steeringStep} from '../src/forge/lesson.js';
import {signed,overswingPayout} from '../src/external/engines.js';
import {simulate} from '../scripts/simulate-decision-onboarding.mjs';
const play=(r,type,index)=>stepJourney(r,{type:'PLAY',action:{type,index}});
const next=r=>stepJourney(stepJourney(r,{type:'FINISH_GATE'}),{type:'SKIP_RELIC'});
test('decision preview permits a non-crossing choice and retains it on reload',()=>{
  let r=startOpening(1000,undefined,true);
  for(let i=0;i<4;i++)r=play(r,'steer',0);
  const d=r.encounter.engineState.deal;
  assert.equal(d.S,-3);
  assert.deepEqual(journeyActions(r),[{type:'steer',index:0},{type:'steer',index:1}]);
  r=play(r,'steer',1);
  assert.equal(r.encounter.engineState.deal.S,-7);
  r=restoreJourneyRun(JSON.parse(JSON.stringify(r)));
  assert.equal(r.decisionOpening,true);
  assert.equal(r.encounter.engineState.deal.S,-7);
});
test('Gate 2 allows black setup cards and free choices after first Flip; Gate 3 permits early Bank',()=>{
  let r=startOpening(1000,undefined,true);
  for(let i=0;i<6;i++)r=play(r,'steer',0);
  r=next(play(r,'bank'));
  assert.equal(r.encounterIndex,1);
  assert.equal(journeyActions(r).filter(a=>a.type==='steer').length,4);
  r=play(play(r,'steer',1),'steer',1);
  assert.deepEqual(journeyActions(r),[{type:'flip'}]);
  r=play(r,'flip');
  assert.ok(journeyActions(r).some(a=>a.type==='steer'));
  assert.ok(journeyActions(r).some(a=>a.type==='bank'));
  r=play(r,'flip');
  assert.deepEqual(journeyActions(r),[{type:'bank'}]);
  r=next(play(r,'bank'));
  assert.equal(r.encounterIndex,2);
  const opening=r;
  assert.deepEqual(journeyActions(opening).map(a=>a.type),Array(4).fill('steer'));
  assert.ok(opening.encounter.engineState.deal.hand.every(id=>signed(id)<0));
  for(let i=0;i<4;i++){
    const trap=play(opening,'steer',i);
    const actions=journeyActions(trap);
    assert.ok(actions.some(a=>a.type==='flip'));
    const cards=actions.filter(a=>a.type==='steer');
    assert.equal(cards.length,3);
    for(const card of cards)assert.ok(play(trap,'steer',card.index).encounter.engineState.lastAction.snap);
    r=play(trap,'flip');
    assert.equal(steeringStep(r),'jackpot');
    assert.equal(r.encounter.engineState.deal.jackpotFactor,2);
    assert.deepEqual(new Set(journeyActions(r).map(a=>a.type)),new Set(['flip','steer','bank']));
    assert.equal(play(r,'bank').encounter.engineState.deal.T,i%2?96:90);
    assert.equal(overswingPayout(r.encounter.engineState,journeyRules(r)),i%2?96:90);
    assert.deepEqual(journeyActions(play(r,'steer',0)),[{type:'bank'}]);
  }
  assert.ok(journeyActions(r).some(a=>a.type==='bank'));
  assert.ok(journeyActions(r).some(a=>a.type==='steer'));
  assert.ok(overswingPayout(r.encounter.engineState,journeyRules(r))<r.encounter.effectiveTarget);
});
test('strategic policy completes both tutorial versions on matched seeds',()=>{
  for(let seed=1000;seed<1010;seed++)for(const decision of [false,true])
    assert.equal(simulate(4,seed,decision).won,true);
});
