import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../src/external/overswingJourney.js';
import {targets,bonus,gateGold,missionFor,missionReward,trackMission} from '../src/external/campaignBalance.js';
import {bossCue,forecast,curseView,clockExpired} from '../src/external/overswingCurses.js';
import {overswingMultiplier,signed} from '../src/external/engines.js';

const copy=x=>JSON.parse(JSON.stringify(x));
const cmd=(r,type,args={})=>J.stepJourney(r,{type,...args});
const ready=r=>{
  if(r.wildRewardAvailable)r=cmd(r,'CHOOSE_WILD',{wildId:J.starterOptions(r.levelNumber,r.mastered)[0]});
  if(r.trialRelic)r=cmd(r,'EQUIP_TRIAL');
  return r;
};
const enter=r=>r.phase==='choosing_relic'?cmd(ready(r),'SKIP_RELIC'):r;
function win(r){
  const attempt=structuredClone(enter(r));
  assert.equal(attempt.phase,'playing');
  attempt.encounter.engineState.deal.T=attempt.encounter.effectiveTarget;
  return cmd(attempt,'FINISH_GATE');
}
function lose(r){
  const attempt=structuredClone(enter(r));
  Object.assign(attempt.encounter.engineState.deal,{pos:40,hand:[],pot:[0],plays:2,T:0});
  const lost=cmd(attempt,'PLAY',{action:{type:'bank'}});
  assert.equal(lost.phase,'retry_offer');
  return lost;
}
function start(profile,l,seed){
  return l===1?J.startOpening(seed,profile):J.resetJourneyAtLevel(profile,null,l,seed).run;
}
const profile=l=>({...J.levelPreview('?level='+l,710).progress,lifetimeGold:5000});
for(let l=1;l<=30;l++){
  test('L'+l+' • target, free retry, paid retry, restart and victory across all gates',()=>{
    for(let g=0;g<3;g++){
      const p=profile(l);
      let r=start(p,l,1000+l);
      for(let i=0;i<g;i++)r=win(r);
      r=enter(r);
      const goal=l===1?[22,24,100][g]:targets[l][g];
      assert.equal(r.encounter.effectiveTarget,goal);
      if(l===1){
        const lost=lose(r);
        const next=cmd(lost,'REPLAY_GATE');
        assert.equal(next.phase,'playing');
        assert.equal(J.journeyGoldBalance(next),J.journeyGoldBalance(r));
        assert.equal(next.encounter.effectiveTarget,goal);
        continue;
      }
      for(const [i,percent] of [90,65,40].entries()){
        const lost=lose(r),cost=i===0?0:250;
        assert.equal(J.journeyRetryPrice(lost),cost);
        if(!i)assert.ok(J.journeyCanRetry({...lost,goldStart:0,treasuryEvents:[]}));
        else assert.equal(J.journeyCanRetry({...lost,goldStart:249,treasuryEvents:[]}),false);
        const next=cmd(J.restoreJourneyRun(copy(lost),p),'BUY_RETRY');
        assert.equal(next.encounter.effectiveTarget,Math.round(targets[l][g]*percent/100));
        assert.equal(J.journeyGoldBalance(next),J.journeyGoldBalance(lost)-cost);
        assert.equal(next.retryCount,i+1);
        assert.notDeepEqual(next.encounter.engineState.deal.deck,r.encounter.engineState.deal.deck);
        r=next;
      }
      const lost=lose(r);
      assert.strictEqual(cmd(lost,'BUY_RETRY'),lost);
      const profile2=J.exitJourney(p,lost);
      let again=start(J.restoreJourneyProgress(copy(profile2)),l,2000+l);
      for(let i=0;i<g;i++)again=win(again);
      assert.equal(enter(again).encounter.effectiveTarget,Math.round(targets[l][g]/4));
      assert.deepEqual(win(again).gateLosses,[0,0,0]);
    }
  });
  test('L'+l+' • intentional early exits, repeated defeats, replays and reloads cannot farm gold',()=>{
    let p=profile(l),seed=l*1000;
    const initial=p.lifetimeGold;
    for(let n=0;n<12;n++){
      let r=start(p,l,++seed);
      r=win(r);
      if(n%2===0)r=win(r);
      if(n%3===0)r=lose(r);
      p=J.recordJourneyGold(p,r);
      assert.deepEqual(J.recordJourneyGold(copy(p),copy(r)),copy(p));
      p=J.exitJourney(p,r);
      const expected=l===1?210:gateGold(l,0)+gateGold(l,1);
      assert.equal(p.lifetimeGold,initial+expected);
    }
    for(let n=0;n<6;n++){
      const r=win(win(win(start(p,l,++seed))));
      assert.equal(r.phase,'won');
      p=J.recordJourneyProgress(J.recordJourneyGold(p,r),r);
      assert.equal(p.lifetimeGold,initial+(l===1?570:2010+123*l)+(l%5===0?bonus[l/5]:0));
      assert.equal(r.bossGold||0,!n&&l%5===0?bonus[l/5]:0);
    }
  });
}
test('quarter payout stays within the amount actually spent and survives a save',()=>{
  const l=10;
  let p=profile(l);
  let r=win(start(p,l,100));
  r=lose(enter(r));
  r=lose(cmd(r,'BUY_RETRY'));
  r=cmd(r,'BUY_RETRY');
  p=J.exitJourney(p,r);
  assert.equal(p.levelEconomy[l].replayBudget,250);
  const again=win(start(copy(p),l,101));
  const refund=Math.round(gateGold(l,0)/4);
  assert.equal(again.completedEncounters[0].coin,refund);
  p=J.exitJourney(p,again);
  const final=win(start(p,l,102));
  assert.equal(final.completedEncounters[0].coin,250-refund);
  assert.equal(J.exitJourney(p,final).levelEconomy[l].replayBudget,0);
});
test('actual Gate 3 modifiers are isolated to multiples of five',()=>{
  for(let l=2;l<=30;l++){
    let r=start(profile(l),l,501);
    for(let g=0;g<3;g++){
      r=enter(r);
      const d=r.encounter.engineState.deal;
      assert.equal(overswingMultiplier({...d,W:20}),12);
      assert.equal(d.curse?.id,g===2?({5:'four',10:'press',15:'bell',20:'hunger',25:'chains',30:'clock'})[l]:undefined);
      const cue=()=>bossCue(curseView(d,J.journeyRules(r)));
      const labels={5:'4 = ×1',10:'WALLS IN 3',15:'BELL IN 3',20:'NO ROYALS',25:'2 LOCKED',30:'22 MOVES'};
      assert.equal(cue(),g===2 ? labels[l]||'' : '');
      if(g===2){
        if(l===5)for(const pos of [-4,4]){
          const attempt=structuredClone(r),deal=attempt.encounter.engineState.deal;
          Object.assign(deal,{S:0,W:4,flipFactor:2,jackpotFactor:2});
          deal.hand[0]=Array.from({length:40},(_,i)=>i).find(i=>signed(i)===pos);
          const next=cmd(attempt,'PLAY',{action:{type:'steer',index:0}});
          assert.equal(overswingMultiplier(next.encounter.engineState.deal),1);
          assert.equal(next.encounter.engineState.lastAction.resetFour,true);
          const v=curseView(d,J.journeyRules(r));
          assert.ok(forecast(v,pos/2,pos/2).resetsFour);
          assert.ok(!forecast(v,pos/2,pos).resetsFour);
          assert.ok(!forecast(v,0,2*pos).resetsFour);
        }
        if(l===10){
          d.curse.moves=2;assert.equal(cue(),'WALLS IN 1');
          d.curse.moves=3;assert.equal(cue(),'WALLS IN 3');
          d.curse.moves=12;assert.equal(cue(),'WALLS SET');assert.equal(curseView(d,J.journeyRules(r)).right,6);}
        if(l===15){
          Object.assign(d,{bellCount:2,flipFactor:4,jackpotFactor:4});
          const a=cmd(r,'PLAY',{action:{type:'flip'}}).encounter.engineState.deal;
          assert.equal(cue(),'FLIP RESETS');
          assert.equal(bossCue(curseView(a,J.journeyRules(r))),'BELL IN 3');
          assert.equal(a.bellCount,0);assert.equal(a.jackpotFactor,1);
        }
        if(l===20)assert.deepEqual(d.royalQueue,[]);
        if(l===25)assert.equal(d.handCap,6);
        if(l===30){
          d.curse.moves=21;assert.equal(cue(),'1 MOVE');
          d.curse.moves=22;assert.equal(cue(),'BANK NOW');assert.ok(clockExpired(d));}
      }
      r=win(r);
    }
  }
});
test('relic purchase is optional, atomic and idempotent',()=>{
  const r=ready(start(profile(16),16,718));
  const relicId=r.offeredRelicIds[0],price=J.journeyRelicPrice(r,relicId);
  assert.ok([225,375].includes(price));
  const poor={...r,goldStart:price-1};
  assert.strictEqual(cmd(poor,'BUY_RELIC',{relicId}),poor);
  const next=cmd({...r,goldStart:price},'BUY_RELIC',{relicId});
  assert.equal(J.journeyGoldBalance(next),0);
  assert.strictEqual(cmd(next,'BUY_RELIC',{relicId}),next);
  assert.equal(J.journeyGoldBalance(enter(r)),r.goldStart);
});
test('optional Gate 2 challenges require opting in and pay once',()=>{
  const seen=new Set();
  for(let seed=100;seed<105;seed++){
    const p=profile(10);
    const offer=win(start(p,10,seed)),id=missionFor(offer);
    seen.add(id);
    assert.equal(win(offer).wonTask,undefined);
    let r=enter(cmd(offer,'TOGGLE_MISSION'));
    assert.equal(missionReward({...r,retryCount:1}),null);
    if(id==='cross')for(let i=0;i<5;i++)r=trackMission(r,{swung:true});
    if(id==='big')r=trackMission(r,{type:'bank',points:1000});
    const won=win(r);
    assert.equal(won.wonTask,id);
    assert.equal(J.journeyGoldBalance(won)-J.journeyGoldBalance(r),gateGold(10,1)+({clean:400,big:500}[id]||0));
    assert.equal(missionFor(win(start(J.exitJourney(p,won),10,seed+10))),null);
  }
  assert.equal(seen.size,5);
});
test('challenge vouchers survive full slots, restarts and reloads without duplicating',()=>{
  for(const id of ['two','cross']){
    const p=profile(10);
    let offer;
    for(let seed=700;seed<705;seed++){
      offer=win(start(p,10,seed));
      if(missionFor(offer)===id)break;
    }
    let r=enter(cmd(offer,'TOGGLE_MISSION'));
    if(id==='cross')for(let i=0;i<5;i++)r=trackMission(r,{swung:true});
    const won=win(r);
    const saved=copy(J.exitJourney(p,won));
    const key=id==='two'?'rerolls':'discounts';
    assert.equal(saved[key],1);
    const next=start(saved,10,315);
    const relicId=next.offeredRelicIds[0];
    const cost=id==='two'?0:Math.ceil(J.journeyRelicPrice({...next,rebate:false},relicId)/2);
    const used=id==='two'?cmd(next,'REROLL_RELICS'):cmd(next,'BUY_RELIC',{relicId});
    assert.notEqual(used,next);
    assert.equal(J.journeyGoldBalance(next)-J.journeyGoldBalance(used),cost);
    const settled=J.recordJourneyGold(saved,used);
    assert.equal(settled[key],0);
    assert.deepEqual(J.recordJourneyGold(settled,used),settled);
  }
});
test('guest Royals are temporary and heroes debit once per new run',()=>{
  for(const [l,id] of [[14,'Q'],[23,'K']]){
    const p=profile(l);
    assert.ok(start(p,l,8).equippedRoyals.includes(id));
    assert.ok(!start(profile(l+1),l+1,9).equippedRoyals.includes(id));
    const hired={...p,ownedHeroIds:['warden','oracle']};
    const {run}=J.resetJourneyAtLevel(hired,null,l,10,'oracle');
    const paid=J.recordJourneyGold(hired,run);
    assert.equal(paid.lifetimeGold,p.lifetimeGold-300);
    assert.equal(J.recordJourneyGold(paid,copy(run)).lifetimeGold,paid.lifetimeGold);
  }
});
