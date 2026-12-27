import { campaignLevel, campaignNextLevel } from '../src/external/overswingCampaign.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startOpening,
  levelPreview,
  stepJourney,
  journeyActions,
  restoreJourneyRun,
  journeyRules,
  journeyGateGoal,
  unlockedWilds, starterOptions, resetJourneyAtLevel, recordJourneyGold, recordJourneyProgress,
} from '../src/external/overswingJourney.js';
import { newOverswing, overswingPayout, signed } from '../src/external/engines.js';
const play = (r, type, index) => stepJourney(r, { type: 'PLAY', action: { type, index } });
const flips = (r, n) => Array.from({ length: n }).reduce((run) => play(run, 'flip'), r);
const openHand = seed => [0,0,0,0,0,0].reduce(r => play(r,'steer',0),startOpening(seed));
const bank = (r) => play(r, 'bank');
const finish = r => stepJourney(r,{type:'FINISH_GATE'});
const next = (r) => stepJourney(finish(r), { type: 'SKIP_RELIC' });
const restore = r => restoreJourneyRun(JSON.parse(JSON.stringify(r)));

function savedHand(run, hand, draws) {
  const {seed}=run.encounter.engineState;
  const prefix=[...hand,...draws];
  const deckOverride=[...prefix,...newOverswing({seed}).deal.deck.filter(c=>!prefix.includes(c))];
  run.encounter.engineState=newOverswing({seed,deckOverride,initialHandSize:hand.length});
  return restore(run);
}

// Round-trip after every move, including both automatic refills and every
// crossing. Saved lessons keep their own deck, legal choices and goal.
function playPairs(run, black, red, lastPair, endPositions) {
  let r = run;
  const prefix = r.encounter.engineState.deal.deck.slice(0,6);
  const positions = [0,black ? -2 : -6,-8,red ? -6 : -5,-3,...endPositions];
  const pot = [];
  for (const index of [black,0,red,0,...lastPair]) {
    const before = r.encounter.engineState.deal;
    assert.equal(play(r,'flip'),r);
    assert.equal(bank(r),r);
    if (lastPair.length===2 && before.plays===4) {
      assert.deepEqual(journeyActions(r),[{type:'steer',index:0}]);
      assert.equal(play(r,'steer',1),r);
    } else {
      assert.deepEqual(journeyActions(r),before.hand.map((_,index) => ({type:'steer',index})));
    }
    r = restore(play(r,'steer',index));
    const { deal:d, lastAction:last, lastRefill } = r.encounter.engineState;
    assert.equal(d.plays,before.plays+1);
    assert.equal(d.S,positions[d.plays]);
    assert.equal(last.snap,false);
    assert.equal(last.zeroBreak,false);
    assert.equal(last.swung,d.plays>=5);
    const deposits = d.plays===1 || d.plays>=5;
    if (deposits) pot.push(before.hand[index]);
    assert.equal(last.destination,deposits?'pot':'discard');
    assert.equal(last.addedToPot,deposits?Math.abs(signed(before.hand[index])):0);
    assert.deepEqual(d.pot,pot);
    assert.equal(d.W,Math.max(0,d.plays-4));
    assert.equal(steeringStep(r),d.plays===5?'swing':null);
    assert.equal(d.T,0);
    assert.equal(d.handCap,6);
    assert.equal(d.ordinaryRefills,Math.min(2,Math.floor(d.plays/2)));
    assert.equal(d.pos,2 + 2*d.ordinaryRefills);
    const refill = d.plays % 2 ? [] : prefix.slice(d.plays,d.plays+2);
    assert.deepEqual(lastRefill,refill);
    assert.deepEqual(d.hand,refill.length ? refill : before.hand.filter((_,i) => i!==index));
    const physical = [...d.hand,...d.pot,...d.discard,...d.deck.slice(d.pos)];
    assert.equal(physical.length,40);
    assert.equal(new Set(physical).size,40);
    if (d.plays===5 && lastPair.length===2) {
      assert.equal(overswingPayout(r.encounter.engineState,journeyRules(r)),black?12:20);
      assert.deepEqual(d.hand,[23]);
    }
  }
  return r;
}

function checkOpeningBank(r,payout) {
  assert.equal(overswingPayout(r.encounter.engineState,journeyRules(r)),payout);
  assert.deepEqual(journeyActions(r),[{type:'bank'}]);
  assert.equal(play(r,'steer',0),r);
  assert.equal(play(r,'flip'),r);
  const paid = restore(bank(r));
  assert.equal(paid.encounter.engineState.deal.T,payout);
  const done = finish(paid);
  assert.equal(done.phase,'choosing_relic');
  assert.equal(done.completedEncounters[0].coin,60);
  assert.equal(done.completedEncounters[0].target,r.encounter.effectiveTarget);
}

test('all four opening paths cross right for ×2 and back left for ×3 before Bank', () => {
  for (const black of [0,1]) for (const red of [0,1]) {
    const r = startOpening(90);
    const { seed, deal } = r.encounter.engineState;
    const prefix = deal.deck.slice(0,6);
    assert.deepEqual(prefix,[25,31,2,11,3,23]);
    assert.deepEqual(prefix.map(signed), [-6,-2,3,2,4,-4]);
    assert.deepEqual(deal.deck.slice(6), newOverswing({seed}).deal.deck.filter(c => !prefix.includes(c)));
    assert.equal(r.encounter.pairedOpening,true);
    assert.equal(r.encounter.returnSwing,true);
    assert.equal(journeyGateGoal(r,0),22);
    assert.equal(r.encounter.effectiveTarget,22);
    const ready = playPairs(r,black,red,[0,0],[1,-3]);
    assert.deepEqual(ready.encounter.engineState.deal.hand,[]);
    checkOpeningBank(ready,black?30:42);
  }
});

test('all eight paths of saved 12-point paired lessons still qualify on the first crossing', () => {
  for (const black of [0,1]) for (const red of [0,1]) for (const cross of [0,1]) {
    const r = startOpening(90);
    const {seed,deal} = r.encounter.engineState;
    const prefix = [25,31,2,11,3,14];
    deal.deck = [...prefix,...newOverswing({seed}).deal.deck.filter(c => !prefix.includes(c))];
    delete r.encounter.returnSwing;
    r.encounter.effectiveTarget = 12;
    const saved = restore(r);
    assert.equal(journeyGateGoal(saved,0),12);
    const ready = playPairs(saved,black,red,[cross],[cross?2:1]);
    checkOpeningBank(ready,((black?2:6)+(cross?5:4))*2);
  }
});

test('older saves finish their original three-card lesson with no pair refills', () => {
  const r = startOpening(90);
  const {seed} = r.encounter.engineState;
  const prefix = [4,29,15,12,3,32];
  const deckOverride = [...prefix,...newOverswing({seed}).deal.deck.filter(c => !prefix.includes(c))];
  delete r.encounter.returnSwing;
  delete r.encounter.pairedOpening;
  r.encounter.effectiveTarget = 60;
  r.encounter.engineState = newOverswing({seed,deckOverride,initialHandSize:3});
  assert.equal(journeyGateGoal(restore(r),0),60);
  assert.deepEqual(journeyActions(r), [0,2].map(index => ({type:'steer',index})));
  assert.equal(play(r,'steer',1),r);
  for (const first of [0,2]) {
    let path = r;
    for (const index of [first, first === 0 ? 0 : 1, 0]) {
      assert.equal(play(path,'flip'),path);
      path = restore(play(path,'steer',index));
      assert.equal(steeringStep(path),path.encounter.engineState.deal.plays===2 ? 'swing' : null);
    }
    const d = path.encounter.engineState.deal;
    assert.deepEqual([d.S,d.hand.length,d.pos,d.pot.length,d.ordinaryRefills],[1,0,3,3,0]);
    assert.deepEqual(journeyActions(path), [{type:'bank'}]);
    assert.equal(bank(path).encounter.engineState.deal.T,first===0?63:84);
  }
});

test('Gate 3 keeps a complete deck and Bank shrinks the hand to a two-slot floor', () => {
  let r = boss(90);
  assert.equal(r.encounterIndex,2);
  const {seed,deal}=r.encounter.engineState;
  const prefix=[6,23,15,34,2,26,21,37];
  assert.deepEqual(deal.deck.slice(0,8),prefix);
  assert.deepEqual(deal.deck.slice(8),newOverswing({seed}).deal.deck.filter(c=>!prefix.includes(c)));
  assert.deepEqual(deal.hand,prefix.slice(0,4));
  assert.equal(deal.startingCapacity,4);
  assert.equal(deal.handCap,4);
  for (const cap of [3,2,2]) {
    r=restore(flips(r,2));
    const before=r.encounter.engineState.deal;
    const payout=overswingPayout(r.encounter.engineState,journeyRules(r));
    assert.ok(payout>0);
    r=restore(bank(r));
    const {deal:d,lastAction}=r.encounter.engineState;
    assert.equal(d.T,before.T+payout);
    assert.equal(d.handCap,cap);
    assert.equal(d.hand.length,cap);
    if (before.handCap>cap) assert.ok(before.hand.includes(lastAction.dropped));
    else assert.equal(lastAction.dropped,null);
    const physical=[...d.hand,...d.discard,...d.deck.slice(d.pos)];
    assert.equal(physical.length,40);
    assert.equal(new Set(physical).size,40);
  }
});

test('all four red, black, red Gate 3 paths clear 450 after two Flips', () => {
  for (const [first,last] of [[6,15],[15,6]]) for (const black of [23,34]) {
    let r=restore(boss(74));
    assert.equal(r.encounter.effectiveTarget,450);
    for (const position of [3,-4]) {
      r=restore(play(r,'flip'));
      assert.equal(r.encounter.engineState.deal.S,position);
    }
    assert.equal(overswingPayout(r.encounter.engineState,journeyRules(r)),80);
    for (const card of [first,black,last]) {
      const index=r.encounter.engineState.deal.hand.indexOf(card);
      r=restore(play(r,'steer',index));
      const {lastAction}=r.encounter.engineState;
      assert.equal(lastAction.card,card);
      assert.equal(lastAction.swung,true);
      assert.equal(lastAction.snap,false);
    }
    const payout=black===23?540:560;
    assert.equal(overswingPayout(r.encounter.engineState,journeyRules(r)),payout);
    const paid=restore(bank(r));
    assert.equal(paid.encounter.engineState.deal.T,payout);
    assert.equal(paid.encounter.engineState.deal.handCap,3);
    assert.equal(paid.encounter.engineState.lastAction.dropped,null);
    assert.equal(finish(paid).phase,'won');

    // The last hand card refills four slots before Bank and three after.
    for (const [run,cap] of [[r,4],[paid,3]]) {
      const {deal,lastRefill}=restore(play(run,'steer',0)).encounter.engineState;
      assert.equal(deal.ordinaryRefills,1);
      assert.deepEqual(lastRefill,deal.deck.slice(6,6+cap));
      assert.deepEqual(deal.hand,lastRefill);
    }
  }
});

test('a saved six-card Gate 3 keeps its winning line and original capacity', () => {
  let r=savedHand(boss(74),[29,14,33,6,25,18],[2,26,21,37]);
  r=restore(flips(r,2));
  for (const index of [3,0,3]) r=restore(play(r,'steer',index));
  r=restore(bank(r));
  assert.equal(r.encounter.engineState.deal.handCap,5);
  assert.equal(finish(r).phase,'won');
});

test('a failed lesson offers the same deal again without a fee', () => {
  const start = boss(1);
  let r = start;
  for (let i = 0; i < 80 && r.phase === 'playing'; i++)
    r = stepJourney(r, { type: 'PLAY', action: journeyActions(r)[0] });
  assert.equal(r.phase, 'retry_offer');
  const retry = stepJourney(r, { type: 'REPLAY_GATE' });
  assert.deepEqual(retry, start);
});
test('a fresh player can claim the win and reload without a card prompt', () => {
  let r = boss(74);
  r = flips(r,2);
  for (let i=0;i<3;i++) r=play(r,'steer',0);
  r = bank(r);
  r = finish(r);
  assert.equal(r.phase, 'won');
  assert.deepEqual(
    r.completedEncounters.map((e) => e.target),
    [22, 24, 450],
  );
  const claim = { type: 'CHOOSE_WILD', wildId: 'shuffle' };
  const won = stepJourney(restoreJourneyRun(JSON.parse(JSON.stringify(r))), claim);
  assert.equal(won.phase, 'won');
  assert.equal(stepJourney(won, claim), won);
  assert.equal(won.treasuryEvents.length, 3);
  const progress=recordJourneyProgress(levelPreview('?level=1').progress,won);
  assert.deepEqual(progress.ownedRoyalIds,[]);
  assert.equal(campaignNextLevel(progress.clearedChapterIds),2);
  assert.deepEqual(won.wildEvents,[]);
});

function boss(seed) {
  const second = next(bank(openHand(seed)));
  return next(bank(flips(play(play(second,'steer',1),'steer',1),2)));
}

function playTwoFlips(run, first, hand) {
  let r=restore(run);
  const {seed, deal}=r.encounter.engineState;
  const prefix=[...hand,2,13];
  const kept=hand.filter(id=>id!==0 && id!==10);
  assert.equal(r.encounter.twoFlipOpening,true);
  assert.equal(journeyGateGoal(r,1),24);
  assert.equal(r.encounter.effectiveTarget,24);
  assert.equal(deal.startingCapacity,hand.length);
  assert.equal(deal.handCap,hand.length);
  assert.deepEqual(deal.hand,hand);
  assert.deepEqual(deal.deck.slice(0,prefix.length),prefix);
  assert.deepEqual(deal.deck.slice(prefix.length),newOverswing({seed}).deal.deck.filter(c=>!prefix.includes(c)));

  const moves = [
    // Card, position, Flip factor, payout, reveal after reload.
    [first,     1, 1,  1, null],
    [10-first,  2, 1,  1, 'draw'],
    [2,         5, 2,  8, 'factor'],
    [13,        9, 3, 24, null],
  ];
  for (const [i,[card,position,factor,payout,reveal]] of moves.entries()) {
    assert.equal(bank(r),r);
    const before=r.encounter.engineState.deal.hand;
    // Black cards stay in the tray throughout both Flips.
    for (const id of kept) assert.equal(play(r,'steer',before.indexOf(id)),r);
    if (i<2) {
      const aces=i===0?[0,10]:[card];
      assert.deepEqual(journeyActions(r),aces.map(id=>({type:'steer',index:before.indexOf(id)})));
      assert.equal(play(r,'flip'),r);
      r=restore(play(r,'steer',before.indexOf(card)));
    } else {
      assert.deepEqual(journeyActions(r),[{type:'flip'}]);
      r=restore(play(r,'flip'));
    }
    const state=r.encounter.engineState, d=state.deal;
    assert.equal(state.lastAction.card,card);
    assert.equal(state.lastAction.snap,false);
    assert.equal(d.S,position);
    assert.deepEqual(d.hand,i===0?hand.filter(id=>id!==first):kept);
    assert.equal(d.ordinaryRefills,0);
    assert.equal(d.flips,Math.max(0,i-1));
    assert.equal(d.pos,hand.length+d.flips);
    assert.equal(d.flipFactor,factor);
    assert.equal(d.W,0);
    assert.equal(d.jackpotFactor,1);
    assert.equal(overswingPayout(state,journeyRules(r)),payout);
    assert.equal(steeringStep(r),reveal);
  }
  assert.deepEqual(journeyActions(r),[{type:'bank'}]);
  assert.equal(play(r,'flip'),r);
  assert.equal(finish(r),r);
  const paid=restore(bank(r));
  assert.equal(paid.encounter.engineState.deal.T,24);
  assert.equal(steeringStep(paid),'banked');
  assert.ok(journeyActions(paid).some(a=>a.type==='flip'));
  const done=finish(paid);
  assert.equal(done.completedEncounters[1].coin,150);
  assert.equal(done.completedEncounters[1].target,24);
  assert.equal(next(paid).encounterIndex,2);
  return paid;
}

function checkGateTwoRefill(run, kept, cap) {
  let r=run;
  const drawFrom=r.encounter.engineState.deal.pos;
  assert.deepEqual(r.encounter.engineState.deal.hand,kept);
  // Keep Playing restores steering and automatic refills.
  for (const card of kept) {
    const hand=r.encounter.engineState.deal.hand;
    assert.deepEqual(journeyActions(r).filter(a=>a.type==='steer'),
      hand.map((_,index)=>({type:'steer',index})));
    r=restore(play(r,'steer',0));
    assert.equal(r.encounter.engineState.lastAction.card,card);
  }
  const {deal,lastRefill}=r.encounter.engineState;
  assert.equal(deal.handCap,cap);
  assert.equal(deal.ordinaryRefills,1);
  assert.deepEqual(lastRefill,deal.deck.slice(drawFrom,drawFrom+cap));
  assert.deepEqual(deal.hand,lastRefill);
  assert.equal(journeyActions(r).filter(a=>a.type==='steer').length,cap);
  assert.equal(finish(r).completedEncounters[1].coin,150);
  return r;
}

test('Gate 2 keeps two black cards through either ace order, both Flips and Bank', () => {
  for (const first of [0,10]) {
    const start=next(bank(openHand(7)));
    const paid=playTwoFlips(start,first,[25,0,10,31]);
    const refill=checkGateTwoRefill(paid,[25,31],4);
    assert.equal(refill.encounter.snapCount,0);
  }
});

test('saved six-card Gate 2 lessons keep their full refill even after a SNAP', () => {
  const hand=[25,31,0,10,24,37];
  for (const first of [0,10]) {
    const start=savedHand(next(bank(openHand(7))),hand,[2,13]);
    const paid=playTwoFlips(start,first,hand);
    const refill=checkGateTwoRefill(paid,[25,31,24,37],6);
    assert.equal(refill.encounter.snapCount,1);
  }
});

test('saved two-ace Gate 2 lessons continue to teach both Flips with an empty hand', () => {
  for (const first of [0,10]) {
    const r=savedHand(next(bank(openHand(7))),[0,10],[2,13]);
    playTwoFlips(r,first,[0,10]);
  }
});

test('saved 100-point Gate 2 lessons still cross with the hand and require four flips', () => {
  let r=next(bank(openHand(7)));
  const {seed}=r.encounter.engineState;
  const prefix=[4,26,20,21,31,22,6];
  const deckOverride=[...prefix,...newOverswing({seed}).deal.deck.filter(c=>!prefix.includes(c))];
  r.encounter.engineState=newOverswing({seed,deckOverride,initialHandSize:2});
  r.encounter.effectiveTarget=100;
  delete r.encounter.twoFlipOpening;
  r=restore(r);
  assert.equal(journeyGateGoal(r,1),100);
  assert.equal(play(r,'steer',1),r);
  for (const n of [2,1]) {
    assert.equal(r.encounter.engineState.deal.hand.length,n);
    assert.equal(play(r,'flip'),r);
    r=restore(play(r,'steer',0));
  }
  for (const score of [24,26,45,68,100]) {
    const state = r.encounter.engineState;
    assert.equal(overswingPayout(state,journeyRules(r)),score);
    assert.equal(state.deal.jackpotFactor,1);
    if(score===100)break;
    assert.deepEqual(journeyActions(r),[{type:'flip'}]);
    r=restore(play(r,'flip'));
  }
  assert.equal(r.encounter.engineState.deal.S,-10);
  assert.deepEqual(journeyActions(r),[{type:'bank'}]);
  const paid=restore(bank(r));
  assert.equal(paid.encounter.engineState.deal.T,100);
  assert.equal(finish(paid).completedEncounters[1].coin,150);
  assert.equal(next(paid).encounterIndex,2);
});

test('Gate 3 introduces Jackpot and returns control after the crossing', () => {
  let r=boss(7);
  for(let i=0;i<2;i++){
    assert.deepEqual(journeyActions(r),[{type:'flip'}]);
    r=play(r,'flip');
  }
  assert.equal(steeringStep(r),'jackpot');
  assert.equal(r.encounter.engineState.deal.jackpotFactor,2);
  assert.deepEqual(new Set(journeyActions(r).map(a=>a.type)),new Set(['flip','steer','bank']));
});

test('boss gives eight flips and can finish from the hand without dead ends', () => {
  for (let seed = 1; seed <= 64; seed++) {
    let r = flips(boss(seed), 8);
    assert.equal(play(r, 'flip'), r);
    for (let i = 0; i < 50 && r.phase === 'playing'; i++) {
      const actions = journeyActions(r);
      assert.ok(actions.length);
      const action = actions.find((a) => a.type === 'bank') || actions[0];
      r = stepJourney(r, { type: 'PLAY', action });
      const {deal,lastRefill}=r.encounter.engineState;
      assert.ok(deal.handCap<=4);
      assert.ok(deal.hand.length<=deal.handCap);
      assert.ok(lastRefill.length<=deal.handCap);
    }
    assert.ok(['won', 'retry_offer'].includes(r.phase));
  }
});

test('level links isolate a fresh campaign and unlock only the intended levels', () => {
  for (const search of ['', '?level=0', '?level=31', '?level=2.5', '?level=3abc', '?level='])
    assert.equal(levelPreview(search), null);
  assert.deepEqual(levelPreview('?level=1'), levelPreview('?opening=1'));
  assert.equal(levelPreview('?level=1').run, null);
  for (let level = 2; level <= 30; level++) {
    const { progress, run } = levelPreview('?level=' + level, 123);
    assert.equal(run.levelNumber, level);
    assert.equal(run.encounterIndex, 0);
    assert.equal(run.phase, 'choosing_relic');
    assert.equal(run.wildRewardAvailable, [8,12,17].includes(level));
    assert.equal(progress.wins, level - 1);
    assert.equal(progress.ownedRoyalIds.length, Number(level > 6));
    assert.equal(progress.lifetimeGold, run.goldStart);
    assert.ok(progress.lifetimeGold > 0);
    assert.ok(!progress.clearedChapterIds.includes(campaignLevel(level).id));
    assert.equal(campaignNextLevel(progress.clearedChapterIds), level);
  }
});

import { countFrame, steeringStep } from '../src/forge/lesson.js';

test('opening milestones survive reloads without skipping the next action', () => {
  let r = startOpening(21);
  for(const [action,expected] of [['steer',null],['steer',null],['steer',null],['steer',null],['steer','swing'],
      ['steer',null],['bank','banked'],['next',null],['steer',null],['steer','draw'],['flip','factor'],['flip',null]]){
    r=action==='next'?next(r):play(r,action,r.encounterIndex===1?1:0);
    r=restoreJourneyRun(JSON.parse(JSON.stringify(r)));
    assert.equal(steeringStep(r),expected);
  }
});

test('score counters use exact monotonic integers from a delayed start through interrupted gains', () => {
  for (const [a, b] of [
    [1, 2],
    [7, 16],
    [3, 9],
    [21, 144],
    [144, 228],
    [990, 3102],
  ]) {
    const steps = Array.from({ length: 33 }, (_, n) => countFrame(a, b, (n - 1) / 30));
    assert.equal(steps[0], a);
    assert.equal(steps.at(-1), b);
    assert.ok(steps.every((x, i) => Number.isInteger(x) && (!i || x >= steps[i - 1]) && x <= b));
    assert.equal(countFrame(steps[12], b + 50, 1), b + 50);
  }
});

test('a single new Wild is taught at each start, claims survive reloads and restarts',()=>{
  for(const [level,expected] of [[8,'shield'],[12,'shuffle'],[17,'polarity']]){
    const {run,progress}=levelPreview('?level='+level,80);
    assert.deepEqual(starterOptions(level),[expected]);
    assert.equal(next(run),run);
    assert.equal(stepJourney(run,{type:'CHOOSE_WILD',wildId:'bad'}),run);
    const claim={type:'CHOOSE_WILD',wildId:expected};
    const taken=restoreJourneyRun(JSON.parse(JSON.stringify(stepJourney(run,claim))),progress);
    assert.equal(stepJourney(taken,claim),taken);
    assert.equal(next(taken).phase,'playing');
    const updated=recordJourneyGold(progress,taken);
    assert.equal(updated.wildInventory[expected],progress.wildInventory[expected]+1);
    assert.equal(recordJourneyGold(updated,taken),updated);
    const replay=resetJourneyAtLevel(updated,taken,level,88);
    assert.equal(replay.run.wildRewardAvailable,false);
    assert.equal(replay.progress.lifetimeGold,progress.lifetimeGold);
  }
});

test('campaign reveals one mechanic at a time and introduces the first Royal after level 6',()=>{
  for(let level=2;level<=12;level++){
    const {run,progress}=levelPreview('?level='+level,22);
    const trial=({3:'vault_seal'})[level];
    assert.equal(run.trialRelic,trial||null);
    assert.equal(run.offeredRelicIds.length,level<3?0:level===3?1:3);
    const royal=progress.ownedRoyalIds.filter(id=>!progress.seenRoyalIds.includes(id));
    assert.ok(Number(!!trial)+Number(run.wildRewardAvailable)+royal.length<=1);
    assert.equal(unlockedWilds(level).length,[8,12,17].filter(n=>level>=n).length);
    if(level===5)assert.equal(run.wildRewardAvailable,false);
    if(level===7)assert.deepEqual(royal,['J']);
    if(level===2){
      const buy={type:'BUY_RELIC',relicId:'vault_seal'};
      assert.equal(stepJourney(run,buy),run);
      assert.deepEqual(next(run).relicIds,[]);
    }
    if(!trial)continue;
    assert.equal(next(run),run);
    const equip={type:'EQUIP_TRIAL'};
    const equipped=stepJourney(run,equip);
    assert.equal(stepJourney(equipped,equip),equipped);
    assert.equal(equipped.goldSpent,0);
    assert.deepEqual(equipped.offeredRelicIds,[]);
    const playing=next(restoreJourneyRun(JSON.parse(JSON.stringify(equipped)),progress));
    assert.deepEqual(playing.relicIds,[trial]);
    assert.equal(playing.phase,'playing');
    const retry=resetJourneyAtLevel(progress,playing,level,35);
    assert.equal(retry.run.trialRelic,null);
    assert.ok(retry.run.offeredRelicIds.length>0);
  }
});

test('first Vault Seal triggers once, then recharges at the next gate',()=>{
  const {run}=levelPreview('?level=3',99);
  let game=next(stepJourney(run,{type:'EQUIP_TRIAL'}));
  const d=game.encounter.engineState.deal;
  Object.assign(d,{pot:[30],plays:2});
  game=bank(game);
  assert.equal(game.encounter.relicUses.vault_seal,1);
  assert.equal(journeyRules(game).bankCapacityLoss,1);
  const deal=game.encounter.engineState.deal;
  Object.assign(deal,{pos:deal.deck.length,hand:[],pot:[0],plays:2,T:2000});
  const shop=bank(game);
  assert.equal(shop.phase,'choosing_relic');
  assert.deepEqual(shop.offeredRelicIds,[]);
  const gate2=next(shop);
  assert.deepEqual(gate2.relicIds,['vault_seal']);
  assert.equal(gate2.goldSpent,0);
  assert.equal(journeyRules(gate2).bankCapacityLoss,0);
});
