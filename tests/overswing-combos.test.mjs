import test from 'node:test';
import assert from 'node:assert/strict';
import {comboLevel,comboQuote,goalFactor,advanceCombo} from '../src/external/overswingCombos.js';
import {overswingQuote,overswingPayout} from '../src/external/engines.js';
import {bankCoinBurst} from '../src/external/overswingFlipFlight.js';
import {bossFor,heroFor,encounterDescription} from '../src/external/overswingEncounters.js';
import {CAMPAIGN_LEVELS,campaignGoal} from '../src/external/overswingCampaign.js';
import {
  startJourney,journeyGateGoal,journeyRules,stepJourney,journeyGoldBalance,
  restoreJourneyRun,journeyEarnedGold,journeyRetryPrice,journeyRerollPrice,
  resetJourneyAtLevel,EMPTY_JOURNEY_PROGRESS,exitJourney,journeyActions,
} from '../src/external/overswingJourney.js';

const fresh=(level=30,options={})=>startJourney(749,10000,level,['J','Q','K'],{
  campaign:true,scoringVersion:1,...options,
});
const play=(run,type,props={})=>stepJourney(run,{type:'PLAY',action:{type,...props}});
const resume=run=>restoreJourneyRun(JSON.parse(JSON.stringify(run)));
const bank=(deal,ids,plain=100,comboLevel=30,gate=2,crown=0)=>
  comboQuote(deal,{relicIds:ids,comboLevel,gate},crown,plain);

test('only new campaigns scale from level 6, and repeated defeats ease pressure without repricing',()=>{
  const old=fresh(30,{scoringVersion:undefined});
  assert.equal(comboLevel(resume(old)),0);
  const progress={...EMPTY_JOURNEY_PROGRESS,clearedChapterIds:CAMPAIGN_LEVELS.slice(0,5).map(l=>l.id)};
  assert.equal(comboLevel(resetJourneyAtLevel(progress,null,6,31).run),6);
  for(const r of [fresh(5),fresh(30,{mode:'daily'}),fresh(30,{mode:'endless'})]){
    assert.equal(comboLevel(r),0);
    assert.equal(journeyRules(r).comboLevel,undefined);
  }
  for(const [losses,cap] of [[0,1],[1,.9],[2,.77],[4,.68]]){
    const run=fresh(30,{gateLosses:[losses,losses,losses]});
    const legacy={...run,scoringVersion:undefined};
    for(let g=0;g<3;g++){
      assert.equal(journeyGateGoal(run,g),Math.round(Math.min(journeyGateGoal(legacy,g),
        Math.round(campaignGoal(30,g)*cap))*[1.26,1.45,1.83][g]));
    }
    assert.equal(journeyRetryPrice(run),journeyRetryPrice(legacy));
    assert.equal(journeyRerollPrice(run),journeyRerollPrice(legacy));
    assert.equal(resume(run).scoringVersion,1);
  }
});

test('multiply once per family, award a trio only on an active family, round only at the end',()=>{
  const duo=['twin_blades','sharpened_edge'], trio=[...duo,'swing_coil'];
  const d={chain:{swings:2}};
  assert.equal(bank(d,duo,50).gain,58);
  assert.equal(bank(d,duo,90).gain,104);
  assert.equal(bank({},trio).gain,100);
  assert.deepEqual(bank(d,trio).hits,['duelist','trio']);
  assert.equal(bank(d,trio).gain,173);
  assert.equal(bank(d,duo,1000,6).gain,1015);
  assert.equal(bank({chain:{zero:true}},['hollow_bell']).gain,160);
  assert.equal(bank({chain:{match:true}},['hollow_bell']).gain,160);
  assert.equal(bank({chain:{swings:1,recovery:true}},['ashen_remains']).gain,175);
});

test('third seal and two safe FLIPs pay flat late bonuses only on qualifying gold',()=>{
  const d={solids:2,chain:{flips:2}};
  const treasurer=['vault_seal'],berserker=['bloodlust'];
  assert.equal(bank(d,treasurer,59).gain,59);
  assert.equal(bank(d,treasurer,60).gain,96+450+300);
  assert.equal(bank(d,[],60,11).gain,60);
  assert.equal(bank(d,[],60,12).gain,310);
  assert.equal(bank(d,[],60,24).gain,410);
  assert.equal(bank(d,berserker,59).extra,0);
  assert.equal(bank(d,berserker,60,23).extra,250);
  assert.equal(bank(d,berserker,60,24,0).extra,250+90);
  assert.equal(bank(d,berserker,60,24,2).extra,250+100+120);
  assert.equal(bank(d,berserker,60).gain,111+250+300+260);
  const copy={};
  advanceCombo(d,copy,{type:'bank',plain:59,points:109});
  assert.equal(copy.solids,2);
  assert.equal(copy.chain.flips,undefined);
});

test('Jack, Queen and King depend on the safe shown card, the return crossing and Crown timing',()=>{
  const move=(before,action)=>{
    const after={};
    advanceCombo(before,after,{type:'steer',swung:true,...action});
    return after;
  };
  const j=move({},{card:40});
  j.scoutNext=2;
  assert.deepEqual(bank(move(j,{type:'flip',card:2}),[]).hits,['Jack']);
  assert.equal(bank(move(j,{type:'flip',card:3}),[]).gain,100);
  const q=move({},{card:44});
  assert.deepEqual(bank(q,['queens_gambit']).hits,['royalist']);
  assert.equal(bank(move(q,{card:4}),[]).gain,125);
  assert.equal(bank(move(q,{card:4,swung:false}),[]).gain,100);
  assert.equal(bank({},[],100,15,0,100).gain,125);
  assert.equal(bank({},[],100,15,0,90).gain,100);
});

test('a shield preserves a streak and only a legal missed BANK appears after SNAP',()=>{
  const r=fresh(15);
  const d=r.encounter.engineState.deal;
  Object.assign(d,{plays:2,pot:[8,9],chain:{flips:2},S:7,W:3});
  d.hand[0]=6;
  r.relicIds=['bloodlust'];
  const amount=overswingPayout(r.encounter.engineState,journeyRules(r));
  const snap=run=>play(run,'steer',{index:0});
  const lost=snap(r), protectedRun=snap({...r,wildShieldArmed:true});
  assert.equal(lost.encounter.missed,amount);
  assert.equal(lost.encounter.engineState.deal.chain.recovery,true);
  assert.equal(protectedRun.encounter.missed,undefined);
  assert.equal(protectedRun.encounter.engineState.deal.chain.flips,2);
  assert.equal(snap({...r,encounter:{...r.encounter,effectiveTarget:0}}).encounter.missed,undefined);
  d.plays=1;
  assert(!journeyActions(r).some(a=>a.type==='bank'));
  assert.equal(snap(r).encounter.missed,undefined);
});

test('settle taxed gold once, pay the fee from ordinary gold and retain the separate boosted score',()=>{
  const r=fresh();
  r.relicIds=['vault_seal'];
  r.encounter.summonFee=50;
  const s=r.encounter.engineState;
  Object.assign(s.deal,{plays:2,pot:[8,9],W:59,solids:2});
  const quote=overswingQuote(s,journeyRules(r));
  assert.equal(quote.plain,969);
  assert.equal(quote.gain,2000);
  const first=play(r,'bank'),event=first.encounter.engineState.lastAction;
  assert.deepEqual(play(resume(r),'bank').encounter.engineState.lastAction,event);
  assert.equal(event.points,quote.gain);
  assert.equal(event.taxPaid,171);
  assert.equal(bankCoinBurst(event).amount,quote.plain);
  assert.equal(journeyGoldBalance(first),10000);
  const won=stepJourney(resume(first),{type:'FINISH_GATE'});
  assert.equal(won.completedEncounters[0].finalScore,2000);
  assert.equal(journeyEarnedGold(won),919);
  assert.equal(journeyGoldBalance(won),10919);
  assert.equal(journeyGoldBalance(resume(won)),10919);
});

test('scaled descriptions retain card thresholds and match the signed adjustments',()=>{
  const factor=goalFactor(30,2);
  assert.match(encounterDescription(bossFor(30),factor),/−137 each.*\+92/);
  assert.match(encounterDescription(heroFor('warden'),factor),/366\+.*110/);
  assert.match(encounterDescription(bossFor(22),1.625),/260 at 400\+.*98 below/);
});

test('exiting a secured boss credits the win and mastery exactly once',()=>{
  let r=fresh(13);
  for(let g=0;g<3;g++){
    if(g)r=stepJourney(r,{type:'SKIP_RELIC'});
    Object.assign(r.encounter.engineState.deal,{plays:2,pot:[8,9],W:1000});
    r=play(r,'bank');
    if(g!==2)r=stepJourney(r,{type:'FINISH_GATE'});
  }
  const p=exitJourney(EMPTY_JOURNEY_PROGRESS,r);
  assert.deepEqual(p.codex.mastery,{warden:['III']});
  const second=exitJourney(p,r);
  assert.deepEqual(second.codex.mastery,p.codex.mastery);
  assert.equal(second.lifetimeGold,p.lifetimeGold);
});
