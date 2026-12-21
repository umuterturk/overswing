import test from 'node:test';
import assert from 'node:assert/strict';
import {debugSession,exitJourney,buyRoyal,buyMarketWild,restoreJourneyProgress,
  resetJourneyAtLevel,startJourney} from '../src/external/overswingJourney.js';
import {campaignNextLevel} from '../src/external/overswingCampaign.js';

test('explicit jumps seed a restorable campaign, leaving unrelated URLs alone',()=>{
  for(let n=1;n<=12;n++){
    const session=debugSession('?test=1&level='+n);
    assert.equal(session.temporary,false);
    const profile=restoreJourneyProgress(JSON.parse(JSON.stringify(session.progress)));
    assert.equal(campaignNextLevel(profile.clearedChapterIds),n);
    assert.equal(profile.wins,n-1);
    assert.equal(profile.lifetimeGold>0,n>1);
    assert.deepEqual(profile.ownedRoyalIds,['J','Q','K'].filter((_,i)=>n>[5,8,11][i]));
  }
  assert.equal(debugSession('?opening=1').temporary,true);
  for(const url of ['','?level=13','?level=0','?gold=10000','?level=2x'])assert.equal(debugSession(url),null);
});

test('market purchases survive restore and carry into the selected fight',()=>{
  const session=debugSession('?level=7&market=1');
  assert.equal(session.view,'market');
  const bought=buyMarketWild(buyRoyal(session.progress,'Q'),'shield');
  const profile=restoreJourneyProgress(JSON.parse(JSON.stringify(bought)));
  const {run}=resetJourneyAtLevel(profile,null,7,123);
  assert.equal(profile.lifetimeGold,session.progress.lifetimeGold-6900);
  assert.deepEqual(run.equippedRoyals,['J','Q']);
  assert.equal(run.wildInventoryStart.shield,1);
  const custom=debugSession('?level=12&royals=none&gold=50000').progress;
  assert.deepEqual(custom.ownedRoyalIds,[]);
  assert.equal(buyRoyal(custom,'K').lifetimeGold,38000);
});

test('exiting credits a secured gate just once and discards an unfinished gate',()=>{
  const {progress}=debugSession('?level=2');
  const run=startJourney(123,progress.lifetimeGold,2);
  assert.equal(exitJourney(progress,run).lifetimeGold,progress.lifetimeGold);
  const target=run.encounter.effectiveTarget;
  run.encounter.engineState.deal.T=target;
  const settled=exitJourney(progress,run);
  assert.equal(settled.lifetimeGold,progress.lifetimeGold+target);
  assert.equal(exitJourney(settled,run).lifetimeGold,settled.lifetimeGold);
});
