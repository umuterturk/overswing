import test from 'node:test';
import assert from 'node:assert/strict';
import {rank,signed} from '../src/external/engines.js';
import {campaignLevel,bossPenalty} from '../src/external/overswingCampaign.js';
import {startJourney,stepJourney,journeySeed,gateGoal} from '../src/external/overswingJourney.js';
import {campaignDeck} from '../src/forge/deals.js';

test('level two varies sign ratios while preserving both signs and a range of ranks',()=>{
  const counts=[0,0,0,0];
  for(let i=0;i<3000;i++){
    const {hand}=startJourney(i,0,2).encounter.engineState.deal;
    assert.equal(hand.length,7);
    const n=hand.filter(id=>signed(id)>0).length;
    counts[Math.min(n,7-n)]++;
    assert.ok(hand.some(id=>rank(id)<=4)&&hand.some(id=>rank(id)>=7));
  }
  assert.equal(counts[0],0);
  for(const n of [1,2,3])assert.ok(Math.abs(counts[n]/3000-[0,.05,.25,.70][n])<.03,counts.join(','));
});

test('early campaign deals are repeatable permutations with progressively shorter safe FLIP openings',()=>{
  for(let level=2;level<=8;level++)for(let i=0;i<300;i++){
    const size=campaignLevel(level).rules.maxHandSize||8;
    const seed=journeySeed(i,i%3,'deck');
    const deck=campaignDeck(seed,level,size);
    assert.deepEqual(deck,campaignDeck(seed,level,size));
    assert.equal(deck.length,40);
    assert.equal(new Set(deck).size,40);
    assert.ok(deck.every(id=>Number.isInteger(id)&&id>=0&&id<40));
    const plus=deck.slice(0,size).filter(id=>signed(id)>0).length;
    assert.ok(plus>0&&plus<size);
    let pos=0;
    for(let j=0;j<([0,0,5,3,2,1][level]||0);j++){
      const next=pos+signed(deck[size+j]);
      assert.ok(Math.abs(next)<=9);
      assert.equal(pos*next<0,j===2||j===3);
      pos=next;
    }
  }
  for(const level of [1,9,10,11,12])assert.equal(campaignDeck(123,level,8),undefined);
});

test('each campaign gate raises the goal and paid retries restore the original deal',()=>{
  for(let level=2;level<=12;level++){
    assert.ok(gateGoal(level,0)<gateGoal(level,1)&&gateGoal(level,1)<gateGoal(level,2));
    assert.ok(bossPenalty(level)>0&&bossPenalty(level)<gateGoal(level,2)*.06);
    const run=startJourney(789,10000,level);
    const initial=structuredClone(run.encounter.engineState.deal);
    assert.equal(run.encounter.effectiveTarget,gateGoal(level,0));
    Object.assign(run.encounter.engineState.deal,{pos:40,hand:[],pot:[0],plays:2,T:0});
    const loss=stepJourney(run,{type:'PLAY',action:{type:'bank'}});
    assert.equal(loss.phase,'retry_offer');
    const retry=stepJourney(loss,{type:'BUY_RETRY'});
    assert.equal(retry.phase,'playing');
    assert.deepEqual(retry.encounter.engineState.deal,initial);
  }
});
