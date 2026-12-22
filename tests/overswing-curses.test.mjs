import test from 'node:test';
import assert from 'node:assert/strict';
import {newOverswing,stepOverswing,overswingActions,overswingPayout,overswingFinal} from '../src/external/engines.js';
import {curseView,forecast,curseDeal,CURSES} from '../src/external/overswingCurses.js';
import * as J from '../src/external/overswingJourney.js';

function setup(id,fields={}) {
  const state=curseDeal(newOverswing({seed:94}),{id});
  Object.assign(state.deal,fields);
  return state;
}
const act=(state,type,rules={})=>stepOverswing(state,{type,index:0},rules);

test('Abyss recenters, deposits the card and triggers exact zero relics',()=>{
  const s=setup('abyss',{S:4,W:3,hand:[24,4],pot:[2]});
  const after=act(s,'steer',{relicIds:['hollow_bell']});
  assert.equal(after.deal.S,0);
  assert.equal(after.deal.W,0);
  assert.deepEqual(after.deal.pot,[2,24]);
  assert.ok(after.lastAction.modifiersApplied.includes('hollow_bell'));
  assert.equal(s.deal.curse.moves,0);
});
test('heavy applies to the departure, scale applies to the landing',()=>{
  for(const [S,W] of [[2,0],[3,1]]){
    const end=act(setup('heavy',{S,hand:[24,5]}),'steer');
    assert.ok(end.lastAction.swung);
    assert.equal(end.deal.W,W);
  }
  const view=curseView(setup('scale').deal,{snapLimit:9});
  assert.equal(forecast(view,0,-8).snap,true);
  assert.equal(forecast(view,3,8).snap,false);
});
test('walls close after six moves, heat relaxes on STEER',()=>{
  const s=setup('walls');
  s.deal.curse.moves=5;
  assert.equal(curseView(act(s,'flip').deal,{}).right,9);
  const h=act(setup('heat'),'flip');
  assert.equal(curseView(h.deal,{}).right,9);
  assert.equal(curseView(act(h,'steer').deal,{}).right,10);
});
test('greed quote and settlement agree, offering settles on third BANK',()=>{
  const s=setup('greed',{plays:2,bankCount:4,pot:[9,19]});
  assert.equal(overswingPayout(s,{bankTax:10}),14);
  assert.equal(act(s,'bank',{bankTax:10}).deal.T,14);
  const last=act(setup('offering',{plays:2,bankCount:2,pot:[9,19]}),'bank');
  assert.equal(last.status,'over');
  assert.equal(overswingFinal(last),20);
});
test('chains conserve cards and unlock once per crossing',()=>{
  const s=setup('chains'),d=s.deal;
  assert.equal(new Set([...d.hand,...d.deck.slice(d.pos)]).size,40);
  Object.assign(d,{hand:[24,6,1],S:3});
  const after=act(act(s,'steer'),'steer');
  assert.equal(after.deal.handCap,d.startingCapacity);
  assert.equal(after.deal.curse.locked,0);
});
test('clock allows the final BANK exactly once',()=>{
  const s=setup('clock',{S:0,hand:[3,7]});
  s.deal.curse.moves=21;
  const a=act(s,'steer');
  assert.deepEqual(overswingActions(a),[{type:'bank'}]);
  const b=act(a,'bank');
  assert.equal(b.status,'over');
  assert.equal(overswingFinal(b),4);
  assert.equal(act(b,'bank'),b);
});
test('shield blocks scar and eternal crown halves accelerated decay',()=>{
  const s=setup('scar',{S:9,hand:[6,8]});
  assert.equal(act(s,'steer').deal.curse.scars,1);
  assert.equal(act(s,'steer',{shieldNextSnap:true}).deal.curse.scars,0);
  const k=setup('crown',{hand:[1,48],crownBonus:100});
  assert.equal(act(k,'steer').deal.crownBonus,80);
  assert.equal(act(k,'steer',{relicIds:['eternal_crown']}).deal.crownBonus,90);
});
function advance(r,win){
  const q=structuredClone(r);
  Object.assign(q.encounter.engineState.deal,{hand:[],pos:40,plays:2,pot:[0],T:win?5000:0});
  const n=J.stepJourney(q,{type:'PLAY',action:{type:'bank'}});
  return J.stepJourney(n,{type:win?'SKIP_RELIC':'BUY_RETRY'});
}
test('only opted-in campaign bosses after 15, restore and retry, relief after two losses',()=>{
  for(const id of CURSES){
    const start=level=>J.startJourney(15,20000,level,[],{campaign:true,bossConfig:{id,ease:true}});
    const gate2=advance(start(16),true);
    const boss=advance(gate2,true);
    const curse=r=>r.encounter.engineState.deal.curse?.id;
    assert.equal(curse(gate2),undefined);
    assert.equal(curse(advance(advance(start(15),true),true)),undefined);
    assert.equal(curse(J.restoreJourneyRun(JSON.parse(JSON.stringify(boss)))),id);
    const retry=advance(boss,false);
    assert.equal(curse(retry),id);
    const relief=advance(retry,false);
    assert.equal(curse(relief),undefined);
    assert.equal(relief.encounter.effectiveTarget,1395);
  }
});

test('live schedule is boss-only, preserves old saves, and leaves level 19 clear',()=>{
  const late=['chains','scale','heavy',undefined,'crown','abyss','scar','heat','scale','chains','heavy','abyss','crown','heavy','walls'];
  const curse=r=>r.encounter.engineState.deal.curse?.id;
  for(let level=2;level<=30;level++){
    const first=J.startJourney(20,50000,level,[],{campaign:true});
    const second=advance(first,true);
    assert.equal(curse(first),undefined);
    assert.equal(curse(second),undefined);
    assert.equal(curse(advance(second,true)),late[level-16]);
    const legacy=structuredClone(second);
    delete legacy.bossConfig;
    assert.equal(curse(advance(J.restoreJourneyRun(legacy),true)),undefined);
  }
});
test('finale relief is per gate, including fresh campaign starts',()=>{
  for(const losses of [0,1,2,3,4,5]){
    const r=J.startJourney(14,50000,30,[],{campaign:true,gateLosses:[losses,0,losses]});
    const pct=losses>=4?75:losses>=2?85:100;
    assert.equal(J.journeyGateGoal(r,0),Math.round(J.gateGoal(30,0)*pct/100));
    assert.equal(J.journeyGateGoal(r,1),J.gateGoal(30,1));
    const boss=advance(advance(r,true),true);
    assert.equal(boss.encounter.effectiveTarget,Math.round(J.gateGoal(30,2)*(losses<2?97:pct)/100));
    assert.equal(boss.encounter.engineState.deal.curse?.id,losses<2?'walls':undefined);
  }
});
test('the Queen and the public risk meter use the actual stops',async()=>{
  const {mirrorAutoDirection}=await import('../src/external/overswingRoyals.js');
  const {snapProbability}=await import('../src/external/overswingTension.js');
  const d=setup('scale',{S:1,scoutNext:9}).deal;
  const view=curseView(d,{snapLimit:9});
  assert.equal(mirrorAutoDirection(d.S,9,44,view),1);
  assert.equal(snapProbability(d,9),0);
  d.S=-1;
  assert.equal(mirrorAutoDirection(d.S,9,46,view),1);
  d.scoutNext=29;
  assert.equal(snapProbability(d,9),1);
});
