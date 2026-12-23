import test from 'node:test';
import assert from 'node:assert/strict';
import {HEROES,bossFor,heroFor,resolveEncounter} from '../src/external/overswingEncounters.js';
import {CAMPAIGN_LEVELS,campaignGoal,bossPenalty} from '../src/external/overswingCampaign.js';
import {opponentForLevel} from '../src/external/overswingEnemies.js';
import {bankBreakCard,overswingPayout,overswingPot} from '../src/external/engines.js';
import {startJourney,journeyRules,stepJourney,restoreJourneyRun} from '../src/external/overswingJourney.js';

const play=(run,type,index)=>stepJourney(run,{type:'PLAY',action:{type,index}});
const runFor=(heroId,level=13)=>startJourney(91828,0,level,[],{campaign:true,heroId});
function strongBank(run){
  const d=run.encounter.engineState.deal;
  Object.assign(d,{plays:2,pot:[8,9],W:11,S:-1});
}

test('campaign bindings cover 90 gates including an unmodified scripted opening',()=>{
  assert.equal(CAMPAIGN_LEVELS.length,30);
  assert.equal(new Set(CAMPAIGN_LEVELS.map(l=>l.id)).size,30);
  assert.equal(bossFor(1),null);
  const named=new Set();
  for(const {number} of CAMPAIGN_LEVELS.slice(1)){
    const data=bossFor(number);
    assert.ok(data.name&&data.limit>0&&data.description);
    assert.equal(opponentForLevel(number).level,number);
    named.add(data.name);
    const goals=[0,1,2].map(i=>campaignGoal(number,i));
    assert.ok(goals[0]>0&&goals[0]<goals[1]&&goals[1]<goals[2]);
    assert.ok(bossPenalty(number)>0);
  }
  assert.equal(named.size,29);
  assert.deepEqual(HEROES.map(h=>h.unlockLevel),[2,11,21]);
  assert.equal(heroFor('legacy').id,'warden');
});

test('Warden protects the first 200+ BANK from shrinking the hand, with matching forecast',()=>{
  let r=runFor('warden');
  const initial=r.encounter.effectiveTarget;
  strongBank(r);
  const rules=journeyRules(r);
  const original=r.encounter.engineState;
  assert.equal(overswingPayout(original,rules),228);
  assert.equal(rules.wardenGuard,true);
  assert.equal(bankBreakCard(original,rules),null);
  const saved=JSON.stringify(r);
  r=play(r,'bank');
  assert.equal(original.deal.T,0);
  assert.equal(original.deal.handCap,7);
  assert.equal(r.encounter.engineState.deal.T,228);
  assert.equal(r.encounter.engineState.deal.handCap,7);
  assert.equal(r.encounter.effectiveTarget,initial-60);
  assert.deepEqual(r.encounter.engineState.lastAction.modifiersApplied,[]);
  assert.deepEqual(play(restoreJourneyRun(JSON.parse(saved)),'bank'),r);
  r=restoreJourneyRun(JSON.parse(JSON.stringify(r)));
  strongBank(r);
  assert.equal(journeyRules(r).bankCapacityLoss,1);
  assert.equal(play(r,'bank').encounter.engineState.deal.handCap,6);
});

test('Warden waits for a qualifying BANK after Vault Seal and Smuggler’s Pocket',()=>{
  let r=runFor('warden');
  r.relicIds=['vault_seal','smugglers_pocket'];
  for(const name of [...r.relicIds,'Warden']){
    strongBank(r);
    const guard=journeyRules(r).wardenGuard;
    assert.equal(!!guard,name==='Warden');
    r=play(r,'bank');
    assert.equal(r.encounter.engineState.deal.handCap,7);
    assert.equal(r.encounter.challenge.heroCount,name==='Warden'?1:0);
    if(!guard)assert.equal(r.encounter.relicUses[name],1);
  }
});

test('Oracle reveals the actual next card without drawing or reseeding it',()=>{
  let r=runFor('oracle');
  const initial=r.encounter.effectiveTarget;
  for(let n=1;n<=3;n++){
    const d=r.encounter.engineState.deal;
    d.S=2;d.deck[d.pos]=24;
    const original=d.deck.slice();
    r=play(r,'flip');
    const next=r.encounter.engineState.deal;
    assert.deepEqual(next.deck,original);
    assert.equal(next.pos,d.pos+1);
    assert.equal(next.scoutNext,n<=2?original[next.pos]:null);
    assert.equal(r.encounter.effectiveTarget,initial-35*Math.min(n,2));
  }
});

test('Reaper adds base points before multiplication, clears on BANK and stacks with other relics',()=>{
  for(const ids of [[],['sharpened_edge']]){
    let r=runFor('reaper');
    r.relicIds=ids;
    const d=r.encounter.engineState.deal;
    d.S=7;d.hand[0]=28;d.plays=1;d.pot=[6];
    const initial=r.encounter.effectiveTarget;
    r=play(r,'steer',0);
    const extra=ids.length?6:3;
    assert.equal(r.encounter.engineState.lastAction.relicGain,extra);
    assert.equal(overswingPot(r.encounter.engineState.deal),7+9+extra);
    assert.equal(r.encounter.effectiveTarget,initial-25);
    r=play(r,'bank');
    assert.equal(r.encounter.engineState.deal.T,(7+9+extra)*3);
    assert.equal(overswingPot(r.encounter.engineState.deal),0);
  }
});

// Each row is a minimal resolved action that triggers one boss rule. Include
// pre-move deal and saved streak facts separately to catch off-by-one errors.
const flip={type:'flip',snap:false};
const cross={type:'steer',snap:false,swung:true,from:6,to:-2,card:27};
const bank={type:'bank',points:10};
const discard={type:'steer',snap:false,destination:'discard'};
const scenarios=[
  [2,-45,cross], [3,-40,cross], [4,-90,flip,{}, {flips:2}],
  [5,50,bank], [5,-50,{...bank,points:200}], [6,25,discard],
  [7,-120,{...flip,zeroBreak:true}], [8,35,{...flip,to:1}],
  [9,-120,bank,{bankCount:1}], [10,40,{...flip,to:-8}],
  [11,-60,cross,{}, {crosses:1}], [12,50,bank,{S:-3}],
  [13,-45,cross], [14,35,flip,{flips:2}],
  [15,-180,{...flip,zeroBreak:true},{},{zeros:1}],
  [16,-80,{...cross,resonanceGained:2}], [17,45,{...flip,to:-1}],
  [18,-55,cross], [19,40,flip,{}, {previous:'flip'}], [20,55,bank],
  [21,-45,{...cross,swung:false,from:0}], [22,60,bank], [22,-160,{...bank,points:401}],
  [23,-55,cross,{},{previous:'flip'}], [24,60,{...flip,addedToPot:7}],
  [25,-140,{...cross,card:40}], [26,-65,bank,{pot:[1,2,3,4,5]}],
  [27,-95,{...cross,from:2}], [28,80,discard,{},{discards:2}],
  [29,-60,bank,{S:2}], [29,60,bank,{S:-2}],
  [30,-75,cross,{},{lastCross:'flip'}], [30,50,cross,{},{lastCross:'steer'}]
];
test('every boss has a reachable unique trigger, only at gate 3, with a strict charge limit',()=>{
  for(const [level,amount,lastAction,deal={},streaks={}] of scenarios){
    const r=runFor('warden',level);
    const goal=r.encounter.effectiveTarget;
    Object.assign(r.encounter.engineState.deal,deal);
    r.encounter.challenge=streaks;
    const event={...r.encounter.engineState,lastAction};
    assert.equal(resolveEncounter(r,event,goal).effectiveTarget,goal);
    r.encounterIndex=2;
    const binding=bossFor(level);
    const result=resolveEncounter(r,event,goal);
    assert.equal(result.effectiveTarget,goal+amount,binding.name);
    assert.equal(result.challenge.bossCount,1);
    assert.ok(result.challenge.feedback.includes(binding.name));
    r.encounter.challenge={...streaks,bossCount:binding.limit};
    assert.equal(resolveEncounter(r,event,goal).effectiveTarget,goal);
  }
});

test('boss changes accumulate alongside SNAP penalties, then freeze when the goal is met',()=>{
  let r=runFor('reaper',30);
  for(let i=0;i<2;i++){
    r.encounter.engineState.deal.T=r.encounter.effectiveTarget;
    r=stepJourney(r,{type:'FINISH_GATE'});
    r=stepJourney(r,{type:'SKIP_RELIC'});
  }
  assert.equal(r.encounterIndex,2);
  const d=r.encounter.engineState.deal;
  const original=r.encounter.effectiveTarget;
  Object.assign(d,{S:6,hand:[28,4,6,7]});
  r=play(r,'steer',0);
  assert.equal(r.encounter.effectiveTarget,original-75-25);
  r=play(r,'steer',0);
  assert.equal(r.encounter.effectiveTarget,original-75-25+50);
  r=play(r,'steer',0);
  assert.equal(r.encounter.effectiveTarget,original-75-25+50+bossPenalty(30));
  r.encounter.engineState.deal.T=r.encounter.effectiveTarget;
  r.encounter.engineState.deal.S=-2;
  const extra=play(r,'steer',0);
  assert.equal(extra.encounter.effectiveTarget,r.encounter.effectiveTarget);
});
