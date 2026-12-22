import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startJourney,stepJourney,journeyActions,journeyGoldBalance,
  journeyRelicPrice,journeyRerollPrice,offerJourneyRelics,journeyRules,
  restoreJourneyRun,recordJourneyProgress,EMPTY_JOURNEY_PROGRESS
} from '../src/external/overswingJourney.js';

// End a gate with an Ace in the Pot; fixtures avoid manipulating draw RNG.
function finish(run,score){
  const d=run.encounter.engineState.deal;
  const prepared={...run,encounter:{...run.encounter,engineState:{
    ...run.encounter.engineState,deal:{
      ...d,pos:d.deck.length,hand:[],pot:[0],plays:2,T:score-1
    }}}};
  assert.deepEqual(journeyActions(prepared),[{type:'bank'}]);
  return stepJourney(prepared,{type:'PLAY',action:{type:'bank'}});
}

test('a new live journey offers a free relic before Gate 1',()=>{
  const run=startJourney(7521,1000,1,[],{shopBeforeFirstGate:true});
  assert.equal(run.phase,'choosing_relic');
  assert.equal(run.shopForGate,0);
  assert.deepEqual(run.relicIds,[]);
  assert.equal(run.offeredRelicIds.length,3);
  assert.deepEqual(run.offeredRelicIds,offerJourneyRelics(run));
  assert.equal(journeyRelicPrice(run),0);
  assert.equal(journeyRerollPrice(run),120);
  assert.deepEqual(journeyActions(run),[]);
  const id=run.offeredRelicIds[0];
  const next=stepJourney(run,{type:'BUY_RELIC',relicId:id});
  assert.equal(next.phase,'playing');
  assert.equal(next.encounterIndex,0);
  assert.deepEqual(next.relicIds,[id]);
  assert.deepEqual(next.purchasedRelicIds,[id]);
  assert.equal(next.goldSpent,0);
  assert.equal(journeyGoldBalance(next),1000);
  assert.equal(stepJourney(run,{type:'BUY_RELIC',relicId:'unknown'}),run);
  assert.equal(stepJourney(next,{type:'BUY_RELIC',relicId:id}),next);
  const skip=stepJourney(run,{type:'SKIP_RELIC'});
  assert.equal(skip.phase,'playing');
  assert.deepEqual(skip.relicIds,[]);
  assert.equal(skip.goldSpent,0);
});

test('relics accumulate between gates, never duplicate, and remain equipped on skip',()=>{
  const initial=startJourney(8642,2000,1,[],{shopBeforeFirstGate:true});
  const first=initial.offeredRelicIds[0];
  const gate1=stepJourney(initial,{type:'BUY_RELIC',relicId:first});
  const shop2=finish(gate1,800);
  assert.equal(shop2.phase,'choosing_relic');
  assert.equal(shop2.shopForGate,1);
  assert.deepEqual(shop2.relicIds,[first]);
  assert.ok(!shop2.offeredRelicIds.includes(first));
  assert.equal(stepJourney(shop2,{type:'BUY_RELIC',relicId:first}),shop2);
  const second=shop2.offeredRelicIds[0];
  const gate2=stepJourney(shop2,{type:'BUY_RELIC',relicId:second});
  assert.deepEqual(gate2.relicIds,[first,second]);
  assert.deepEqual(gate2.purchasedRelicIds,gate2.relicIds);
  const shop3=finish(gate2,1800);
  assert.equal(shop3.shopForGate,2);
  assert.ok(shop3.offeredRelicIds.every(id=>!shop3.relicIds.includes(id)));
  const skipped=stepJourney(shop3,{type:'SKIP_RELIC'});
  assert.deepEqual(skipped.relicIds,gate2.relicIds);
  const gate3=stepJourney(shop3,{type:'BUY_RELIC',relicId:shop3.offeredRelicIds[0]});
  assert.equal(gate3.encounterIndex,2);
  assert.equal(gate3.phase,'playing');
  assert.equal(gate3.relicIds.length,3);
  assert.equal(gate3.goldSpent,0);
  assert.deepEqual(journeyRules(gate3).relicIds,gate3.relicIds);
  const abandoned=stepJourney(gate3,{type:'ABANDON'});
  const progress=recordJourneyProgress(EMPTY_JOURNEY_PROGRESS,abandoned);
  assert.deepEqual(progress.discoveredRelicIds,gate3.relicIds);
});

test('a retry is still the same gate, keeping its purchased relic and its cost',()=>{
  const shop=startJourney(9342,2000,1,[],{shopBeforeFirstGate:true});
  const id=shop.offeredRelicIds.find(id=>id!=='merchants_coin');
  const first=stepJourney(shop,{type:'BUY_RELIC',relicId:id});
  const lost=finish(first,799);
  assert.equal(lost.phase,'retry_offer');
  const retried=stepJourney(lost,{type:'BUY_RETRY'});
  assert.equal(retried.phase,'playing');
  assert.equal(retried.encounterIndex,0);
  assert.deepEqual(retried.relicIds,[id]);
  assert.deepEqual(retried.purchasedRelicIds,[id]);
  assert.deepEqual(retried.encounter.relicUses,{});
  assert.equal(retried.goldSpent,first.goldSpent+800,'no second relic charge');
  assert.deepEqual(retried.encounter.engineState.deal.deck,first.encounter.engineState.deal.deck,
    'gate replay must reuse the original shuffled deck');
});

test('older saved cumulative relics are cleared or reduced to the current gate purchase',()=>{
  const first=finish(startJourney(3589,1000),800);
  const current=stepJourney(first,{type:'BUY_RELIC',relicId:first.offeredRelicIds[0]});
  const {purchasedRelicIds,shopForGate,mode,...oldCurrent}=current;
  oldCurrent.treasuryEvents=[...oldCurrent.treasuryEvents,
    {id:oldCurrent.runId+'|relic:1',amount:-360,lifetimeDelta:0}];
  const playing=restoreJourneyRun(oldCurrent);
  assert.deepEqual(playing.relicIds,current.relicIds);
  assert.deepEqual(playing.purchasedRelicIds,current.relicIds);

  const second=finish(current,1800);
  const oldShop={...second,relicIds:current.relicIds};
  delete oldShop.purchasedRelicIds;
  delete oldShop.shopForGate;
  const restored=restoreJourneyRun(oldShop);
  assert.equal(restored.phase,'choosing_relic');
  assert.deepEqual(restored.relicIds,[],'the old gate relic is not carried forward');
  assert.deepEqual(restored.purchasedRelicIds,current.relicIds);
  assert.equal(restored.shopForGate,2);
  assert.equal(restored.offeredRelicIds.length,3);
  assert.equal(journeyRelicPrice(restored),0);

  const withoutCurrentPayment={...oldCurrent,encounterIndex:2,
    encounter:{...oldCurrent.encounter,encounterId:'ember_keeper'}};
  assert.deepEqual(restoreJourneyRun(withoutCurrentPayment).relicIds,[],
    'a relic cannot be active if it was never bought for this gate');
});
