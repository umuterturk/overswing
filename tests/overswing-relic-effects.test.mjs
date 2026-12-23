import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newOverswing,overswingActions,stepOverswing,overswingPayout,
  bankBreakCard,overswingPot,overswingMultiplier,seeded
} from '../src/external/engines.js';
import {royalId} from '../src/external/overswingRoyals.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from '../src/external/overswingJourneyContent.js';
import {relicStatus} from '../src/external/overswingRelics.js';

const flip={type:'flip'},steer={type:'steer',index:0},bank={type:'bank'};
const build=(...relicIds)=>({relicIds});
function fixture(overrides={}){
  const state=newOverswing({seed:314});
  return {...state,deal:{...state.deal,...overrides}};
}
const fired=(s,id)=>assert.ok(s.lastAction.modifiersApplied?.includes(id),id+' should fire');
const status=(s,id)=>relicStatus(id,s.deal);

test('relic catalogue has six complete schools and a gradual path to 30',()=>{
  const {relics}=LAST_FLAME;
  assert.equal(relics.length,30);
  assert.equal(Object.keys(LAST_FLAME_RELICS).length,30);
  const schools=new Set(relics.map(r=>r.archetype));
  assert.equal(schools.size,6);
  for(const school of schools){
    assert.deepEqual(relics.filter(r=>r.archetype===school).map(r=>r.rarity).sort(),
      school==='treasurer'?['common','common','common','rare','rare']:['common','common','epic','rare','rare']);
  }
  assert.deepEqual(Array.from({length:12},(_,i)=>relics.filter(r=>r.level<=i+1).length),
    [0,0,1,3,4,5,7,9,11,12,14,15]);
  assert.ok(relics.every(r=>r.description&&r.title&&r.id));
});

test('safe FLIP streak survives a crossing independent of the regular FLIP factor',()=>{
  const rules=build('bloodlust','heart_of_the_furnace');
  let s=fixture({pos:0,deck:[0,21,2,23,4,25,6,27,8,29]});
  for(let i=1;i<=10;i++){
    s=stepOverswing(s,flip,rules);
    assert.equal(s.lastAction.snap,false);
    if(i%3===0)fired(s,'bloodlust');
    if(i===4)assert.equal(status(s,'heart_of_the_furnace'),'READY');
    if(i===5)fired(s,'heart_of_the_furnace');
  }
  assert.equal(s.deal.flipStreak,0);
  assert.equal(s.deal.relicPoints,17); // 3× Bloodlust + rank 5
  assert.equal(status(s,'heart_of_the_furnace'),'USED');
  assert.equal(overswingPot(s.deal),72);
  const quote=overswingPayout(s,rules);
  const after=stepOverswing(s,bank,rules);
  assert.equal(after.deal.T,quote);
  assert.equal(overswingPot(after.deal),0);
  assert.equal(status(after,'heart_of_the_furnace'),'0/4');
  assert.equal(status(after,'bloodlust'),'0/3');
});

test('Burning Fuse waits until a tier is at stake, saves it once, then resets per Pot',()=>{
  const rules=build('burning_fuse');
  let s=fixture({pos:0,deck:[1,23,21,20,4]});
  s=stepOverswing(s,flip,rules);
  assert.equal(status(s,'burning_fuse'),'');
  s=stepOverswing(s,flip,rules);
  assert.equal(s.deal.W,1);
  s=stepOverswing(s,flip,rules);
  assert.equal(s.deal.W,1);
  assert.equal(s.lastAction.swingPenalty,false);
  fired(s,'burning_fuse');
  s=stepOverswing(s,flip,rules);
  assert.equal(s.deal.W,0);
  assert.equal(status(s,'burning_fuse'),'USED');
  s=stepOverswing(s,bank,rules);
  assert.equal(status(s,'burning_fuse'),'');
  const zero=stepOverswing(fixture({pos:0,deck:[24],S:5,W:4}),flip,rules);
  assert.equal(zero.deal.W,0);
  assert.equal(status(zero,'burning_fuse'),'');
});

test('Duelist chain rewards the actual crossing order, once per Pot for Rhythm',()=>{
  const rules=build('twin_blades','sharpened_edge','executioners_rhythm');
  let s=fixture({S:7,hand:[28,7,38,18,29,16]});
  s=stepOverswing(s,steer,rules);
  fired(s,'sharpened_edge');
  assert.equal(s.deal.S,-2);
  s=stepOverswing(s,steer,rules);
  fired(s,'twin_blades');
  assert.equal(s.deal.relicPoints,8);
  assert.equal(status(s,'executioners_rhythm'),'2/3');
  const paused=JSON.parse(JSON.stringify(s));
  s=stepOverswing(s,steer,rules);
  assert.deepEqual(stepOverswing(paused,steer,rules),s);
  assert.equal(status(paused,'executioners_rhythm'),'2/3');
  fired(s,'executioners_rhythm');
  assert.equal(s.deal.jackpotFactor,2);
  assert.equal(s.lastAction.jackpotTierGained,true);
  for(let i=0;i<3;i++)s=stepOverswing(s,steer,rules);
  assert.equal(s.deal.jackpotFactor,2);
  assert.equal(s.deal.relicPoints,18);
  assert.equal(status(s,'executioners_rhythm'),'USED');
});

test('Merchant’s Coin tops up a small BANK after tax and never pays on an empty pot',()=>{
  const s=fixture({pot:[9,19],plays:2,W:7});
  const rules=build('merchants_coin');
  assert.equal(overswingPayout(s,rules),160);
  assert.equal(overswingPayout(fixture(),rules),0);
  const taxed={...rules,bankTax:10};
  assert.equal(overswingPayout(s,taxed),164);
  const after=stepOverswing(s,bank,taxed);
  fired(after,'merchants_coin');
  assert.equal(after.lastAction.gross,180);
  assert.equal(after.lastAction.taxPaid,16);
  assert.equal(after.lastAction.points,164);
  assert.equal(overswingPayout(fixture({pot:[9],W:14}),rules),150);
});

test('interest, third-bank Idol and Devil percentages stack additively and respect tax',()=>{
  const s=fixture({bankCount:2,pot:[9],plays:2,W:5,flipFactor:10});
  const rules=build('compound_interest','golden_idol');
  assert.equal(status(s,'golden_idol'),'2/3');
  assert.equal(overswingPayout(s,rules),960);
  const full={...build(...rules.relicIds,'devils_bargain'),bankTax:5,snapLimit:7};
  const after=stepOverswing(s,bank,full);
  assert.equal(after.lastAction.gross,1110);
  assert.equal(after.deal.T,1054);
  assert.equal(after.deal.T,overswingPayout(s,full));
  for(const id of full.relicIds)fired(after,id);
  assert.equal(overswingPayout(fixture({bankCount:8,pot:[9]}),rules),17);
});

test('Smuggler restores a slot before a card could break and respects starting capacity',()=>{
  const rules=build('smugglers_pocket');
  const s=fixture({bankCount:1,handCap:4,startingCapacity:5,hand:[1,2,3,4],pot:[8],plays:2});
  assert.ok(bankBreakCard(s)!=null);
  assert.equal(bankBreakCard(s,rules),null);
  const after=stepOverswing(s,bank,rules);
  assert.equal(after.deal.handCap,4);
  assert.equal(after.lastAction.dropped,null);
  fired(after,'smugglers_pocket');
  const floor=fixture({bankCount:1,handCap:2,startingCapacity:2,hand:[1,2],pot:[8],plays:2});
  assert.equal(stepOverswing(floor,bank,rules).deal.handCap,2);
});

test('SNAP recovery caps the base, saves a single earned tier and preserves the next-crossing reward',()=>{
  const rules=build('ashen_remains','phoenix_heart','vengeful_spirit');
  const s=fixture({pot:[9,19,29,39,8],S:9,W:4,flipFactor:3,jackpotFactor:3,hand:[3,1,24,2,8]});
  const snap=stepOverswing(s,steer,rules);
  assert.equal(snap.lastAction.lost,49);
  assert.equal(snap.lastAction.recoveredBase,24);
  assert.equal(overswingPot(snap.deal),24);
  assert.equal(overswingMultiplier(snap.deal),2);
  fired(snap,'phoenix_heart');
  fired(snap,'ashen_remains');
  assert.equal(status(snap,'vengeful_spirit'),'READY');
  const first=stepOverswing(snap,steer,rules);
  const second=stepOverswing(first,steer,rules);
  fired(second,'vengeful_spirit');
  assert.equal(second.deal.W,2);
  assert.equal(second.lastAction.gain,2);
  assert.equal(status(second,'vengeful_spirit'),'');
  const next=stepOverswing({...second,deal:{...second.deal,S:9}},steer,rules);
  assert.equal(next.deal.W,0);
  assert.equal(next.lastAction.recoveredBase,7);
  const small=stepOverswing({...s,deal:{...s.deal,pot:[9,19]}},steer,rules);
  assert.equal(small.lastAction.recoveredBase,12);
});

test('Ember Shield takes priority over all loss relics and does not spend the Phoenix',()=>{
  const s=fixture({pot:[9,29],S:9,W:2,plays:2,hand:[3,1]});
  const rules=build('ashen_remains','phoenix_heart','vengeful_spirit','grave_robber');
  const after=stepOverswing(s,steer,{...rules,shieldNextSnap:true});
  assert.ok(after.lastAction.shielded);
  assert.equal(after.lastAction.modifiersApplied,undefined);
  assert.equal(overswingPot(after.deal),20);
  assert.equal(after.deal.W,2);
  assert.equal(status(after,'vengeful_spirit'),'');
  assert.equal(after.deal.relicState.phoenixUsed,undefined);
  assert.deepEqual(after.deal.hand,[1]);
});

test('Grave Robber transfers an ordinary card from discard without copying it',()=>{
  const rules=build('grave_robber');
  const queen=royalId('Q',2);
  const s=fixture({pot:[9,21,queen],S:9,hand:[4,8],handCap:2,pos:0,deck:[5]});
  const snap=stepOverswing(s,steer,rules);
  fired(snap,'grave_robber');
  assert.equal(snap.lastAction.recoveredCard,21);
  assert.deepEqual(snap.deal.hand,[8,21]);
  assert.deepEqual(snap.deal.discard,[9,queen,4]);
  assert.deepEqual(s.deal.pot,[9,21,queen]);
  const full=stepOverswing(s,flip,rules);
  assert.equal(full.lastAction.recoveredCard,undefined);
});

test('Bone Collector counts discarded STEER cards only, across multiple pots',()=>{
  const rules=build('bone_collector');
  let s=fixture({hand:[0,1,2,20,21,22]});
  for(let i=0;i<3;i++)s=stepOverswing(s,steer,rules);
  assert.equal(status(s,'bone_collector'),'2/3');
  s=stepOverswing(s,bank,rules);
  s=stepOverswing(s,steer,rules);
  assert.equal(status(s,'bone_collector'),'2/3');
  s=stepOverswing(s,steer,rules);
  fired(s,'bone_collector');
  assert.equal(s.deal.relicPoints,4);
  assert.equal(status(s,'bone_collector'),'0/3');
});

test('Lantern previews two actual FLIPs, then narrows and clears after the second draw',()=>{
  const rules=build('jacks_lantern');
  const jack=royalId('J',0);
  let s=fixture({S:-6,hand:[jack,1],pos:0,deck:[22,21,33]});
  s=stepOverswing(s,steer,rules);
  fired(s,'jacks_lantern');
  assert.deepEqual([s.deal.scoutNext,s.deal.scoutSecond],[22,21]);
  s=stepOverswing(s,flip,rules);
  assert.deepEqual([s.deal.scoutNext,s.deal.scoutSecond],[21,null]);
  s=stepOverswing(s,flip,rules);
  assert.equal(s.deal.scoutNext,null);
  assert.equal(s.lastAction.card,21);
  const lone=fixture({S:-6,hand:[jack],handCap:2,pos:0,deck:[4,1,30,33]});
  const refill=stepOverswing(lone,steer,rules);
  assert.deepEqual([refill.deal.scoutNext,refill.deal.scoutSecond],[30,33]);
});

test('Queen, Crown and Bloodline count distinct safe Royals and banked King only on later payouts',()=>{
  const rules=build('queens_gambit','eternal_crown','royal_bloodline');
  const queen=royalId('Q',0),king=royalId('K',2);
  const s=fixture({S:4,hand:[queen,king,0],crownBonus:100,plays:1});
  const crossing=stepOverswing(s,{...steer,direction:-1},rules);
  for(const id of rules.relicIds)fired(crossing,id);
  assert.equal(crossing.deal.W,2);
  assert.equal(crossing.deal.crownBonus,95);
  assert.equal(crossing.deal.relicPoints,4);
  assert.equal(status(crossing,'royal_bloodline'),'+10%');
  const banked=stepOverswing(crossing,bank,rules);
  assert.equal(banked.lastAction.points,98); // floor(16 × 3 × 2.05)
  assert.equal(status(banked,'royal_bloodline'),'+20%');
  assert.deepEqual(crossing.deal.relicState.lineage,['Q']);
  const fail=stepOverswing(s,{...steer,direction:1},rules);
  assert.equal(status(fail,'royal_bloodline'),'+0%');
});

test('exact zero keeps a single best factor then a crossing triggers Black Sun once per pot',()=>{
  const rules=build('hollow_bell','philosophers_stone','the_black_sun');
  let s=fixture({S:4,W:3,flipFactor:5,jackpotFactor:2,hand:[23,2,25,12,11,26,14]});
  s=stepOverswing(s,steer,rules);
  fired(s,'philosophers_stone');
  fired(s,'hollow_bell');
  assert.equal(overswingMultiplier(s.deal),5);
  assert.equal(status(s,'the_black_sun'),'READY');
  assert.equal(s.deal.relicPoints,6);
  s=stepOverswing(s,steer,rules);
  s=stepOverswing(s,steer,rules);
  fired(s,'the_black_sun');
  assert.equal(s.deal.jackpotFactor,3);
  assert.equal(status(s,'the_black_sun'),'USED');
  s=stepOverswing(s,steer,rules);
  assert.equal(overswingMultiplier(s.deal),1);
  assert.equal(s.deal.relicPoints,12);
  s=stepOverswing(s,steer,rules);
  s=stepOverswing(s,steer,rules);
  assert.equal(s.deal.jackpotFactor,1);
});

test('Crimson Resonance increases matching suit gains and respects 12 point cap',()=>{
  const rules=build('crimson_resonance');
  for(const start of [0,4,8,12]){
    const s=fixture({S:-3,pot:[1],hand:[9,22],resonancePoints:start});
    const after=stepOverswing(s,steer,rules);
    assert.equal(after.deal.resonancePoints,Math.min(12,start+4));
    assert.equal(after.lastAction.resonanceGained,start===12?0:4);
    if(start!==12)fired(after,'crimson_resonance');
  }
});

test('Mirror charge is tracked even when the reversed STEER causes a SNAP',()=>{
  const s=fixture({S:9,hand:[29,0]});
  const rules={...build('mirror_shard'),polarityReverse:true,mirrorShard:true};
  const after=stepOverswing(s,steer,rules);
  assert.equal(after.lastAction.snap,true);
  fired(after,'mirror_shard');
  assert.equal(relicStatus('mirror_shard',after.deal,{mirror_shard:1}),'USED');
});

test('mixed builds preserve card identity, payout previews, immutability and termination',()=>{
  const relics=LAST_FLAME.relics;
  for(let seed=1;seed<=80;seed++){
    const rng=seeded(seed);
    let s=newOverswing({seed,royals:[40,45,50]});
    const ids=new Set();
    while(ids.size<6)ids.add(relics[Math.floor(rng()*relics.length)].id);
    const rules={relicIds:[...ids],summonBeforeRefill:true,snapLimit:7+seed%4,bankTax:5*(seed%4)};
    let turns=0;
    while(s.status==='playing'){
      const legal=overswingActions(s,rules);
      const action=legal[Math.floor(rng()*legal.length)];
      const before=JSON.stringify(s);
      const next=stepOverswing(s,action,rules);
      assert.equal(JSON.stringify(s),before);
      assert.notEqual(s,next);
      if(action.type==='bank')assert.equal(next.lastAction.points,overswingPayout(s,rules));
      s=next;
      const d=s.deal;
      const cards=[...d.hand,...d.pot,...d.discard,...d.royalQueue,...d.deck.slice(d.pos)];
      assert.equal(cards.length,43);
      assert.equal(new Set(cards).size,43);
      assert.ok(Number.isSafeInteger(d.T)&&d.T>=0&&d.hand.length<=d.handCap);
      assert.ok(++turns<100);
    }
  }
});

test('Steady Hand cannot spend its charge when there is no SWING tier to save',()=>{
  const rules={...build('steady_hand'),steerNoncrossPenalty:0};
  const first=stepOverswing(fixture({hand:[0,22,20,1]}),steer,rules);
  assert.deepEqual(first.lastAction.modifiersApplied,[]);
  const crossing=stepOverswing(first,steer,rules);
  assert.equal(crossing.deal.W,1);
  const saved=stepOverswing(crossing,steer,rules);
  fired(saved,'steady_hand');
  assert.equal(saved.deal.W,1);
});

test('hero benefits without equipment clear on BANK or loss and cannot consume a relic',()=>{
  const s=fixture({pot:[9,8],relicPoints:3,S:8,hand:[3,0],plays:2});
  const banked=stepOverswing(s,bank,{wardenGuard:true,bankCapacityLoss:0});
  assert.equal(banked.lastAction.points,22);
  assert.deepEqual(banked.lastAction.modifiersApplied,[]);
  assert.equal(banked.deal.handCap,s.deal.handCap);
  assert.equal(overswingPot(banked.deal),0);
  assert.equal(overswingPot(stepOverswing(s,steer).deal),0);
  assert.equal(overswingPot(stepOverswing(s,steer,{shieldNextSnap:true}).deal),22);
});
