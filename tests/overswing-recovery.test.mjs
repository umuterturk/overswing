import test from 'node:test';
import assert from 'node:assert/strict';
import {signed,rank} from '../src/external/engines.js';
import {campaignLevel} from '../src/external/overswingCampaign.js';
import {recoveryDeck,recoveryTier,campaignDeck} from '../src/forge/deals.js';
import {startJourney,stepJourney,levelPreview,resetJourneyAtLevel,restoreJourneyRun,
  journeyWildBalance,journeyRetryPrice,journeyGoldBalance} from '../src/external/overswingJourney.js';
import {sortDeckCards} from '../src/external/overswingReveal.js';

function finish(run,win=false){
  const copy=structuredClone(run);
  Object.assign(copy.encounter.engineState.deal,{pos:40,hand:[],pot:[0],plays:2,T:win?5000:0});
  return stepJourney(copy,{type:'PLAY',action:{type:'bank'}});
}
const skip=r=>stepJourney(r,{type:'SKIP_RELIC'});
const retry=r=>stepJourney(r,{type:'BUY_RETRY'});
const deal=r=>r.encounter.engineState.deal;

test('assistance never weakens a baseline hand or opening, including narrow limits',()=>{
  for(let level=2;level<=12;level++){
    const {maxHandSize:size=8,snapLimit:limit=10}=campaignLevel(level).rules;
    assert.equal(recoveryTier(level,0),0);
    assert.equal(recoveryTier(level,1),level<9?1:0);
    assert.equal(recoveryTier(level,5),4);
    for(let seed=1;seed<=40;seed++){
      assert.deepEqual(recoveryDeck(seed,level,size,0,limit),campaignDeck(seed,level,size));
      for(let tier=1;tier<=4;tier++){
        const deck=recoveryDeck(seed,level,size,tier,limit),hand=deck.slice(0,size);
        assert.deepEqual([...deck].sort((a,b)=>a-b),Array.from({length:40},(_,i)=>i));
        const positive=hand.filter(c=>signed(c)>0).length;
        assert.ok(Math.min(positive,size-positive)>=(tier===1?3:Math.floor(size/2)));
        assert.ok(hand.some(c=>rank(c)<=4)&&hand.some(c=>rank(c)>=7));
        let position=0;
        const prefix=Math.max([0,0,5,3,2,1][level]||0,[0,0,2,4,5][tier]);
        for(let i=0;i<prefix;i++){
          const next=position+signed(deck[size+i]);
          assert.ok(Math.abs(next)<=limit);
          if(i===2||i===3)assert.ok(position*next<0);
          position=next;
        }
      }
    }
  }
});

test('losses stay on the failed gate across restarts and clear on success',()=>{
  const {progress,run}=levelPreview('?level=2',55);
  const loss=finish(skip(run));
  assert.ok(journeyGoldBalance(loss)<journeyRetryPrice(loss));
  assert.equal(retry(loss),loss);
  const restarted=resetJourneyAtLevel(progress,loss,2,56);
  const first=skip(restarted.run);
  assert.equal(first.encounter.recoveryTier,1);
  const second=skip(finish(first,true));
  assert.equal(second.encounter.recoveryTier,0);
  const loss2=finish(second);
  assert.deepEqual(loss2.gateLosses,[0,1,0]);
  const again=resetJourneyAtLevel(restarted.progress,loss2,2,57);
  assert.deepEqual(again.run.gateLosses,[0,1,0]);
  assert.equal(skip(again.run).encounter.recoveryTier,0);
  const replay=skip(finish(skip(again.run),true));
  assert.equal(replay.encounter.recoveryTier,1);
  assert.deepEqual(finish(replay,true).gateLosses,[0,0,0]);
  assert.deepEqual(resetJourneyAtLevel(again.progress,null,1,58).run.gateLosses,[0,0,0]);
});

test('late retries preserve royals, item refunds, relic and paid reveal while changing only the new attempt',()=>{
  const base=startJourney(444,50000,12,['J','Q','K'],{campaign:true,wildInventory:{shield:1}});
  let run=stepJourney({...base,relicIds:['swing_coil']},{type:'BUY_REVEAL'});
  for(let n=1;n<=3;n++){
    run=stepJourney(run,{type:'USE_WILD',wildId:'shield'});
    assert.equal(journeyWildBalance(run).shield,0);
    const loss=finish(run);
    const next=retry(loss);
    assert.deepEqual(next,retry(restoreJourneyRun(JSON.parse(JSON.stringify(loss)))));
    assert.equal(next.encounter.recoveryTier,n-1);
    assert.equal(journeyWildBalance(next).shield,1);
    assert.equal(journeyGoldBalance(next),journeyGoldBalance(loss)-journeyRetryPrice(loss));
    assert.deepEqual(next.relicIds,['swing_coil']);
    assert.deepEqual(deal(next).royalQueue,deal(base).royalQueue);
    assert.deepEqual(next.revealedCardIds,deal(next).deck.slice(deal(next).pos).sort(sortDeckCards));
    assert.equal(next.revealPurchaseCount,1);
    if(n===1)assert.deepEqual(deal(next),deal(base));
    else assert.notDeepEqual(deal(next).deck,deal(run).deck);
    const flipped=stepJourney(next,{type:'PLAY',action:{type:'flip'}});
    assert.equal(flipped.encounter.engineState.lastAction.card,deal(next).deck[deal(next).pos]);
    assert.deepEqual(deal(flipped).deck,deal(next).deck);
    run=next;
  }
  const loss=finish(run);
  assert.equal(retry(loss),loss);
  assert.equal(loss.gateLosses[0],4);
});

test('the fourth assist tier is reachable on a fresh run without extending paid retry limits',()=>{
  const {progress}=levelPreview('?level=5',777);
  let run=startJourney(777,20000,5,[],{campaign:true});
  for(let loss=1;loss<=4;loss++){
    run=finish(run);
    assert.equal(run.gateLosses[0],loss);
    if(loss<4)run=retry(run);
  }
  assert.equal(retry(run),run);
  const fresh=resetJourneyAtLevel(progress,stepJourney(run,{type:'ACCEPT_DEFEAT'}),5,778);
  assert.equal(skip(fresh.run).encounter.recoveryTier,4);
  assert.equal(fresh.run.retryCount,0);
  assert.equal(levelPreview('?level=5',778).run.encounter.recoveryTier,0);
});
