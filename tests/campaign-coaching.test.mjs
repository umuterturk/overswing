import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../src/external/overswingJourney.js';
import {bankLesson} from '../src/forge/lesson.js';
import {overswingMultiplier,overswingPayout,signed,applySwing} from '../src/external/engines.js';

const play=(run,type,index)=>J.stepJourney(run,{type:'PLAY',action:{type,index}});
function coaching(run){
  const rules=J.journeyRules(run),s=run.encounter.engineState,d=s.deal;
  const legal=J.journeyActions(run);
  const crosses=legal.filter(a=>a.type==='steer'&&applySwing(d.S,d.W,signed(d.hand[a.index]),rules.snapLimit).swung);
  return bankLesson(run,crosses,overswingPayout(s,rules),legal.some(a=>a.type==='bank'),overswingMultiplier(d),rules);
}
test('boss coaching previews a real crossing after Jackpot',()=>{
  let r=J.startOpening(21);
  for(let i=0;i<6;i++)r=play(r,'steer',0);

  r=J.stepJourney(play(r,'bank'),{type:'FINISH_GATE'});
  r=J.stepJourney(r,{type:'SKIP_RELIC'});
  r=play(play(r,'steer',1),'steer',1);
  for(let i=0;i<2;i++)r=play(r,'flip');
  r=J.stepJourney(J.stepJourney(play(r,'bank'),{type:'FINISH_GATE'}),{type:'SKIP_RELIC'});
  r=play(play(r,'flip'),'flip');
  assert.equal(coaching(r),null); // The guided crossing has no early Bank option.
  r.encounter.guided=false;
  const before=structuredClone(r),tip=coaching(r);
  assert.ok(tip.factor>overswingMultiplier(r.encounter.engineState.deal));
  assert.deepEqual(r,before);
  r=play(r,'steer',tip.index);
  assert.equal(r.encounter.engineState.lastAction.swung,true);
  assert.equal(overswingMultiplier(r.encounter.engineState.deal),tip.factor);
  assert.ok(overswingPayout(r.encounter.engineState,J.journeyRules(r))>=r.encounter.effectiveTarget);
  assert.equal(coaching(r),null);
});
test('rank-based fees survive campaign reloads and daily fees are unchanged',()=>{
  const p=J.levelPreview('?level=9',123).progress;
  const base={...p,ownedRoyalIds:['J'],equippedRoyalIds:['J'],lifetimeGold:30000};
  const paid=J.buyRoyal(J.buyRoyal(base,'Q'),'K');
  const start=p=>J.resetJourneyAtLevel(p,null,9,72).run;
  assert.deepEqual(J.summonFees(start(p)),[0,75,125]);
  assert.deepEqual(J.summonFees(start(J.toggleRoyalEquipped(paid,'Q'))),[0,75,50]);
  let r=J.stepJourney(start(JSON.parse(JSON.stringify(paid))),{type:'SKIP_RELIC'});
  for(let i=0;i<3;i++){
    r=play(r,'steer',0);
    assert.equal(J.journeySummonPrice(r),[90,210,420][Math.floor((r.encounter.engineState.deal.royalQueue[0]-40)/4)]);
    r=J.restoreJourneyRun(JSON.parse(JSON.stringify(play(r,'summon'))));
  }
  assert.equal(r.encounter.summonFee,undefined);
  assert.equal(J.journeyGoldBalance(r),15780);
  assert.deepEqual(J.summonFees(J.startChallenge('daily','warden',123)),[0,75,125]);
});
