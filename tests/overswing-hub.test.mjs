import test from 'node:test';
import assert from 'node:assert/strict';
import {debugSession,exitJourney,buyRoyal,buyMarketWild,restoreJourneyProgress,
  resetJourneyAtLevel,startJourney,stepJourney,journeyActions,recordJourneyProgress,starterOptions} from '../src/external/overswingJourney.js';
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

test('a Level 7 purchase stays equipped and summonable in the opening hand of each Level 8 gate',()=>{
  const profile=buyRoyal(debugSession('?level=7').progress,'Q');
  const clear=run=>{
    run.encounter.engineState.deal.T=run.encounter.effectiveTarget;
    return stepJourney(run,{type:'FINISH_GATE'});
  };
  let seven=resetJourneyAtLevel(profile,null,7,717).run;
  seven=stepJourney(seven,{type:"CHOOSE_WILD",wildId:starterOptions(7)[0]});
  for(let i=0;i<3;i++)seven=clear(stepJourney(seven,{type:'SKIP_RELIC'}));
  assert.equal(seven.phase,'won');
  const saved=restoreJourneyProgress(JSON.parse(JSON.stringify(recordJourneyProgress(profile,seven))));
  let eight=resetJourneyAtLevel(saved,seven,8,818).run;
  eight=stepJourney(eight,{type:"EQUIP_TRIAL"});
  const play=action=>{eight=stepJourney(eight,{type:'PLAY',action});};
  const ready=()=>journeyActions(eight).some(action=>action.type==='summon');
  for(let i=0;i<3;i++){
    eight=stepJourney(eight,{type:'SKIP_RELIC'});
    assert.deepEqual(eight.equippedRoyals,['J','Q']);
    const queue=eight.encounter.engineState.deal.royalQueue.slice();
    assert.equal(queue.length,2);
    assert.equal(ready(),false);
    for(const card of queue){
      play({type:'steer',index:0});
      assert.equal(ready(),true);
      play({type:'summon'});
      assert.equal(eight.encounter.engineState.deal.hand.at(-1),card);
      assert.equal(eight.encounter.engineState.deal.ordinaryRefills,0);
      assert.equal(ready(),false);
    }
    play({type:'steer',index:0});
    assert.equal(ready(),false);
    eight=clear(eight);
  }
  assert.equal(eight.phase,'won');
});
