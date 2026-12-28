import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../src/external/overswingJourney.js';
import {overswingMultiplier,overswingPayout,overswingPot} from '../src/external/engines.js';
import {missionReward} from '../src/external/campaignBalance.js';

const start=(level=2,gold=570)=>J.startJourney(388,gold,level,[],{campaign:true,balance71:true,scoringVersion:1});
const engine=r=>r.encounter.engineState;
const deal=r=>engine(r).deal;
const burn=(r,index=0)=>J.stepJourney(r,{type:'BURN',index,card:deal(r).hand[index]});
const enter=r=>J.stepJourney(r,{type:'SKIP_RELIC'});
const reload=r=>J.restoreJourneyRun(JSON.parse(JSON.stringify(r)));
const play=(r,id)=>J.stepJourney(r,{type:'PLAY',action:id==='flip'?{type:id}:{type:'steer',index:deal(r).hand.indexOf(id)}});
function win(r){
  const copy=structuredClone(r);
  deal(copy).T=r.encounter.effectiveTarget;
  return J.stepJourney(copy,{type:'FINISH_GATE'});
}

test('L2 G1 • at −5, burning the last 5♥ keeps 30 ×8 and deals exactly the next seven cards',()=>{
  const r=[5,'flip',12,'flip',17,27,'flip',36,30,'flip'].reduce(play,start());
  const d=deal(r),snapshot=structuredClone(r);
  assert.deepEqual(d.hand,[4]);
  assert.equal(d.S,-5);
  assert.equal(overswingPot(d),30);
  assert.equal(overswingMultiplier(d),8);
  assert.equal(overswingMultiplier(deal(play(r,4))),1);
  assert.equal(J.burnRefillCount(r,0),7);
  const paid=burn(r),after=deal(paid);
  assert.deepEqual(r,snapshot);
  assert.equal(J.journeyGoldBalance(paid),520);
  assert.deepEqual(after.hand,d.deck.slice(d.pos,d.pos+7));
  assert.deepEqual(after.discard,[...d.discard,4]);
  assert.equal(after.pos,d.pos+7);
  assert.equal(after.ordinaryRefills,d.ordinaryRefills+1);
  assert.deepEqual(engine(paid).lastAction,{type:'burn',index:0,card:4,refilled:after.hand});
  assert.deepEqual(engine(paid).lastRefill,after.hand);
  for(const key of ['deck','S','pot','T','W','flipFactor','jackpotFactor','handCap','plays','flips','flipStreak'])
    assert.deepEqual(after[key],d[key],key);
  const crossed=play(reload(paid),7);
  assert.equal(deal(crossed).S,3);
  assert.equal(overswingPayout(engine(crossed),J.journeyRules(crossed)),456);
});

test('One debit per gate across reloads and retries. Only actual Burns increase the price',()=>{
  const initial=start();
  let r=initial;
  for(let gate=0;gate<3;gate++){
    const price=50*(gate+1);
    assert.deepEqual(J.burnOffer(r),{price,used:gate,affordable:true});
    const wallet=J.journeyGoldBalance(r);
    const paid=reload(burn(r));
    assert.equal(J.journeyGoldBalance(paid),wallet-price);
    assert.ok(J.burnUsed(paid));
    assert.equal(J.burnPrice(paid),price);
    assert.equal(J.burnOffer(paid),null);
    assert.strictEqual(burn(paid),paid);
    const retry=J.stepJourney({...paid,phase:'retry_offer'},{type:'BUY_RETRY'});
    assert.equal(retry.phase,'playing');
    assert.equal(J.journeyGoldBalance(retry),wallet-price);
    assert.strictEqual(burn(retry),retry);
    r=enter(win(retry));
  }
  assert.equal(r.phase,'won');
  assert.equal(J.burnGoldSpent(r),300);
  assert.equal(r.goldSpent,300);
  const saved=J.recordJourneyGold({...J.EMPTY_JOURNEY_PROGRESS,lifetimeGold:570},r);
  assert.equal(saved.lifetimeGold,570+2256-300);
  assert.strictEqual(J.recordJourneyGold(saved,reload(r)),saved);
  assert.equal(J.burnPrice(enter(win(enter(win(initial))))),50);
  assert.equal(J.burnPrice(enter(win(enter(win(burn(initial)))))),100);
  const reset=J.resetJourneyAtLevel(J.levelPreview('?level=2',388).progress,burn(initial),2,389);
  assert.equal(J.journeyGoldBalance(reset.run),520);
  assert.deepEqual(J.burnOffer(enter(reset.run)),{price:50,used:0,affordable:true});
});

test('An ordinary Burn opens a slot without triggering card effects or consuming a move',()=>{
  const r=enter(win(start(30)));
  r.wildShieldArmed=true;
  r.relicIds=['bone_collector','twin_blades'];
  r.mission={id:'reserve',helped:false};
  const d=deal(r);
  Object.assign(d,{royalQueue:[41],hand:[48,...d.hand.slice(1)],crownBonus:80,
    curse:{id:'clock',moves:21},relicState:{bones:2,crosses:1},plays:1,pot:[3]});
  const snapshot=structuredClone(d);
  assert.equal(J.burnRefillCount(r,2),0);
  const paid=burn(r,2);
  assert.deepEqual(deal(paid),{...snapshot,hand:d.hand.filter((_,i)=>i!==2),discard:[d.hand[2]]});
  assert.ok(paid.wildShieldArmed);
  assert.equal(paid.mission.helped,true);
  assert.equal(missionReward(paid),null);
  assert.equal(missionReward(r),'reserve');
  assert.equal(J.journeyActions(paid).some(a=>a.type==='bank'),false);
  assert.ok(J.journeyActions(paid).some(a=>a.type==='summon'));
  assert.deepEqual(paid.wildEvents,[]);
  assert.deepEqual(paid.wildUsedIds,[]);
});

test('Normal refill rules preserve a Royal, handle a short deck, advance Scout and respect Carry',()=>{
  for(const [hand,left,count] of [[[0],1,1],[[0,41],10,6],[[0,41,45],10,0]]){
    const r=start(),d=deal(r);
    Object.assign(d,{hand,pos:d.deck.length-left});
    d.scoutNext=d.deck[d.pos];
    d.scoutSecond=d.deck[d.pos+1]??null;
    assert.equal(J.burnRefillCount(r,0),count);
    const paid=burn(r),after=deal(paid);
    assert.deepEqual(after.hand,[...hand.slice(1),...d.deck.slice(d.pos,d.pos+count)]);
    assert.equal(after.scoutNext,d.deck[after.pos]??null);
    assert.equal(after.scoutSecond,d.deck[after.pos+1]??null);
    assert.equal(J.journeyActions(paid).some(a=>a.type==='carry'),count===0);
  }
});

test('Reject invalid selection, stale confirmation, insufficient gold and unavailable states without charging',()=>{
  const r=start(2,50),d=deal(r);
  assert.equal(J.journeyGoldBalance(burn(r)),0);
  const poor=start(2,49);
  assert.equal(J.burnOffer(poor).affordable,false);
  assert.strictEqual(burn(poor),poor);
  for(const c of [{index:0},{index:0,card:d.hand[1]},{index:'0',card:d.hand[0]},{index:-1,card:0},{index:99,card:1}])
    assert.strictEqual(J.stepJourney(r,{type:'BURN',...c}),r);
  d.hand[0]=40;
  assert.strictEqual(burn(r),r);
  const empty=start(),royals=start(),expired=start(),over=start();
  deal(empty).pos=deal(empty).deck.length;
  deal(royals).hand=[41,44];
  deal(expired).curse={id:'clock',moves:22};
  engine(over).status='over';
  for(const locked of [J.startOpening(19),start(1),empty,royals,expired,over,{...r,phase:'choosing_relic'}]){
    assert.equal(J.burnOffer(locked),null);
    assert.strictEqual(burn(locked),locked);
  }
});

test('Daily and Endless spend only challenge gold. A fresh wave resets the Burn price',()=>{
  for(const mode of ['daily','endless']){
    const r=enter(J.startChallenge(mode,'warden',10001)),paid=burn(r);
    assert.equal(J.journeyGoldBalance(paid),J.journeyGoldBalance(r)-50);
    assert.strictEqual(J.recordJourneyGold(J.EMPTY_JOURNEY_PROGRESS,paid),J.EMPTY_JOURNEY_PROGRESS);
    if(mode==='endless'){
      const end=win(burn(enter(win(burn(enter(win(paid)))))));
      assert.equal(J.burnGoldSpent(end),300);
      const next=enter(J.stepJourney(end,{type:'CONTINUE_ENDLESS'}));
      assert.equal(next.wave,2);
      assert.equal(J.journeyGoldBalance(next),J.journeyGoldBalance(end));
      assert.equal(J.burnOffer(next).price,50);
    }
  }
});
