import test from 'node:test';
import assert from 'node:assert/strict';
import {startJourney,stepJourney,journeyActions,journeySummonPrice,journeyGoldBalance,journeyEarnedGold,
  journeyRunScore,journeyRetryPrice,restoreJourneyRun,recordJourneyGold,exitJourney,
  EMPTY_JOURNEY_PROGRESS,buyRoyal} from '../src/external/overswingJourney.js';

const start=gold=>startJourney(555,gold,12,['J','Q','K'],{campaign:true});
function play(run,type,index=0){
  const next=stepJourney(run,{type:'PLAY',action:{type,index}});
  assert.notEqual(next,run,type);
  return next;
}
function summon(run,price){
  const ready=play(run,'steer');
  assert.equal(journeySummonPrice(ready),price);
  return play(ready,'summon');
}
const reload=r=>restoreJourneyRun(JSON.parse(JSON.stringify(r)));
function qualify(run){
  const copy=structuredClone(run);
  copy.encounter.engineState.deal.T=run.encounter.effectiveTarget;
  return copy;
}

test('Royal purchases respect exact balances and never recharge an owned card',()=>{
  for(const [id,price] of Object.entries({J:0,Q:4500,K:9000})){
    const p={...EMPTY_JOURNEY_PROGRESS,lifetimeGold:price};
    if(price)assert.equal(buyRoyal({...p,lifetimeGold:price-1},id).ownedRoyalIds.length,0);
    const paid=buyRoyal(p,id);
    assert.equal(paid.lifetimeGold,0);
    assert.deepEqual(paid.equippedRoyalIds,[id]);
    assert.equal(buyRoyal(paid,id),paid);
  }
});

test('fees are pending until victory, qualify on gross points and settle exactly once',()=>{
  const profile={...EMPTY_JOURNEY_PROGRESS,lifetimeGold:2000};
  let run=start(2000);
  assert.equal(stepJourney(run,{type:'PLAY',action:{type:'summon'}}),run);
  run=summon(run,0);
  run=reload(summon(run,75));
  assert.equal(run.encounter.summonFee,75);
  run=summon(run,125);
  assert.equal(run.encounter.summonFee,200);
  assert.equal(journeyGoldBalance(run),2000);
  assert.equal(exitJourney(profile,run).lifetimeGold,2000);
  const ready=qualify(run),net=ready.encounter.effectiveTarget-200;
  const done=stepJourney(ready,{type:'FINISH_GATE'});
  assert.equal(done.phase,'choosing_relic');
  assert.equal(done.completedEncounters[0].summonFee,200);
  assert.equal(journeyRunScore(done),net);
  assert.equal(journeyEarnedGold(done),net);
  assert.equal(journeyGoldBalance(done),2000+net);
  assert.equal(exitJourney(profile,ready).lifetimeGold,2000+net);
  const paid=recordJourneyGold(profile,done);
  assert.equal(recordJourneyGold(paid,reload(done)).lifetimeGold,2000+net);
  const next=stepJourney(done,{type:'SKIP_RELIC'});
  assert.equal(summon(next,0).encounter.summonFee,0);
});

test('low balance protects all summons and a later purchase never changes a prior quote',()=>{
  for(const balance of [0,1999]){
    const run=summon(summon(summon(start(balance),0),0),0);
    assert.equal(run.encounter.summonFee,0);
  }
  const run=summon(summon(start(2049),0),75);
  const burned=stepJourney(run,{type:'BURN',index:0,card:run.encounter.engineState.deal.hand[0]});
  assert.equal(journeyGoldBalance(burned),1999);
  assert.equal(summon(burned,0).encounter.summonFee,75);
});

test('a failed gate discards pending fees and a retry starts with a free summon',()=>{
  let run=summon(summon(start(5000),0),75);
  for(let i=0;i<100&&run.phase==='playing';i++){
    const actions=journeyActions(run);
    const action=actions.find(a=>a.type==='flip')||actions.find(a=>a.type==='steer')||actions[0];
    run=stepJourney(run,{type:"PLAY",action});
  }
  assert.equal(run.phase,'retry_offer');
  assert.equal(journeyGoldBalance(run),5000);
  const next=stepJourney(run,{type:'BUY_RETRY'});
  assert.equal(journeyGoldBalance(next),5000-journeyRetryPrice(run));
  assert.equal(summon(next,0).encounter.summonFee,0);
});
