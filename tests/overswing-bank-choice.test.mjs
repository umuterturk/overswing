import test from 'node:test';
import assert from 'node:assert/strict';
import {newOverswing,stepOverswing,overswingActions,bankBreakCard} from '../src/external/engines.js';
import {startOpening,startJourney,stepJourney,canFinishGate,restoreJourneyRun,journeyEarnedGold,
  journeyGoldBalance} from '../src/external/overswingJourney.js';

const play=(r,type)=>stepJourney(r,{type:'PLAY',action:{type}});
const claim=r=>stepJourney(r,{type:'FINISH_GATE'});
const skip=r=>stepJourney(r,{type:'SKIP_RELIC'});

test('one BANK action removes the displayed random card with no duplicate or missing cards',()=>{
  const slots=new Set();
  for(let seed=0;seed<128;seed++){
    const s=newOverswing({seed}),d=s.deal;
    d.pot=d.deck.slice(d.pos,d.pos+2);d.pos+=2;d.plays=2;
    const id=bankBreakCard(s);
    slots.add(d.hand.indexOf(id));
    assert.deepEqual(overswingActions(s).filter(a=>a.type==='bank'),[{type:'bank'}]);
    const next=stepOverswing(s,{type:'bank'});
    assert.equal(next.lastAction.dropped,id);
    assert.deepEqual(next.deal.hand,d.hand.filter(x=>x!==id));
    assert.equal(next.deal.handCap,7);
    assert.deepEqual(next.deal.discard,[...d.pot,id]);
    assert.equal(stepOverswing(next,{type:'bank'}),next);
    assert.equal(stepOverswing(structuredClone(s),{type:'bank'}).lastAction.dropped,id);
    assert.equal(bankBreakCard(s,{bankCapacityLoss:0}),null);
    assert.equal(stepOverswing(s,{type:'bank'},{bankCapacityLoss:0}).lastAction.dropped,null);
  }
  assert.equal(slots.size,8);
});

test('a free slot, the hand floor or a departing King prevents an extra break',()=>{
  for(const [hand,handCap] of [[[0,1],3],[[0,1],2],[[0,48,1],3]]){
    const s=newOverswing({seed:30});
    Object.assign(s.deal,{hand,handCap,pot:[5],plays:2});
    const next=stepOverswing(s,{type:'bank'});
    assert.equal(next.lastAction.dropped,null);
    assert.deepEqual(next.deal.hand,[0,1]);
  }
});

test('only banked Gold qualifies, and the player can continue or leave a Pot behind for the same payout',()=>{
  let run=startOpening(19);
  for(let i=0;i<3;i++)run=stepJourney(run,{type:'PLAY',action:{type:'steer',index:0}});
  run=skip(claim(play(run,'bank')));
  for(let i=0;i<2;i++)run=stepJourney(run,{type:'PLAY',action:{type:'steer',index:0}});
  for(let i=0;i<4;i++)run=play(run,'flip');
  assert.equal(claim(run),run);
  run=play(run,'bank');
  assert.equal(canFinishGate(run),true);
  assert.equal(journeyEarnedGold(run),60);
  const saved=restoreJourneyRun(JSON.parse(JSON.stringify(run)));
  const extra=play(saved,'flip');
  assert.equal(extra.encounter.engineState.deal.pot.length,1);
  const done=claim(extra);
  assert.equal(journeyGoldBalance(done),210);
  assert.equal(claim(done),done);
  assert.equal(done.treasuryEvents.length,2);
  const d=extra.encounter.engineState.deal;
  d.deck[d.pos]=1;
  const bonus=play(play(extra,'flip'),'bank');
  assert.equal(canFinishGate(bonus),true);
  assert.equal(journeyEarnedGold(claim(bonus)),210);
  assert.equal(canFinishGate(skip(claim(bonus))),false);
});

test('a boss SNAP during extra play cannot revoke a cleared gate or duplicate a reward',()=>{
  let run=startJourney(71,0,6,[],{campaign:true});
  for(let gate=0;gate<3;gate++){
    const d=run.encounter.engineState.deal;
    Object.assign(d,{T:run.encounter.effectiveTarget-1,pot:[9],plays:2});
    run=play(run,'bank');
    assert.ok(canFinishGate(run));
    if(gate!==2)run=skip(claim(run));
  }
  const {engineState:{deal:d},effectiveTarget}=run.encounter;
  d.S=10;d.deck[d.pos]=5;
  const snap=play(run,'flip');
  assert.equal(snap.encounter.snapCount,1);
  assert.equal(snap.encounter.effectiveTarget,effectiveTarget);
  const won=claim(snap);
  assert.equal(won.phase,'won');
  assert.equal(won.completedEncounters.length,3);
  assert.equal(won.treasuryEvents.length,3);
  assert.equal(claim(won),won);
  assert.equal(won.completedEncounters[2].finalScore,d.T);
});
