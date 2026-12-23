import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startChallenge,startJourney,stepJourney,restoreJourneyRun,recordJourneyGold,
  recordJourneyProgress,journeyRunScore,journeyGoldBalance,journeyWildBalance,
  journeyCanMirror,journeyRules,journeyGateGoal,journeyRerollPrice,offerJourneyRelics,
  levelPreview,EMPTY_JOURNEY_PROGRESS,resetJourneyAtLevel,isValidJourney,gateGoal
} from '../src/external/overswingJourney.js';
import {draftPool} from '../src/external/overswingDraft.js';
import {LAST_FLAME_RELICS} from '../src/external/overswingJourneyContent.js';
import {CAMPAIGN_LEVELS} from '../src/external/overswingCampaign.js';
import {signed} from '../src/external/engines.js';
import {builds,chronicle} from '../src/premium/codex.js';
import {linkedRelic} from '../src/external/relicLinks.js';

const enter=run=>stepJourney(run,run.offeredRelicIds.length?
  {type:'BUY_RELIC',relicId:run.offeredRelicIds[0]}:{type:'SKIP_RELIC'});
const restore=run=>restoreJourneyRun(JSON.parse(JSON.stringify(run)));
function clear(run){
  const engine=run.encounter.engineState;
  const ready={...run,encounter:{...run.encounter,engineState:{...engine,
    deal:{...engine.deal,T:run.encounter.effectiveTarget}}}};
  return stepJourney(ready,{type:'FINISH_GATE'});
}
function win(run){
  for(let i=0;i<3;i++){
    assert.equal(run.phase,'choosing_relic');
    const entered=enter(run);
    assert.equal(entered.encounter.effectiveTarget,journeyGateGoal(run,i));
    run=clear(entered);
  }
  assert.equal(run.phase,'won');
  return run;
}

test('daily deal, Royal order, gate rules and offers use UTC date independently of profile and attempt',()=>{
  const a=startChallenge('daily','oracle',Date.UTC(2026,0,1));
  const b=startChallenge('daily','reaper',Date.UTC(2026,0,1,23,59,59,999));
  const c=startChallenge('daily','oracle',Date.UTC(2026,0,2));
  assert.equal(a.heroId,'warden');
  assert.equal(a.dailyDate,'2026-01-01');
  assert.notEqual(a.runId,b.runId);
  assert.deepEqual({...a,runId:b.runId},b);
  assert.notEqual(a.runSeed,c.runSeed);
  assert.deepEqual(a.equippedRoyals,['J','Q','K']);
  assert.deepEqual(journeyWildBalance(a),{shield:1,polarity:1,shuffle:1});
  assert.equal(journeyGoldBalance(a),1500);
  assert.equal(a.shopForGate,0);
  assert.deepEqual(restore(a),a);
  const won=win(a);
  assert.strictEqual(stepJourney(won,{type:'CONTINUE_ENDLESS'}),won);
  const saved=recordJourneyProgress(EMPTY_JOURNEY_PROGRESS,won);
  assert.deepEqual(saved.dailyBest,{date:a.dailyDate,score:journeyRunScore(won),won:true});
  assert.strictEqual(recordJourneyProgress(saved,won),saved);
  assert.strictEqual(recordJourneyProgress(saved,stepJourney(b,{type:'ABANDON'})),saved);
  const tomorrow=recordJourneyProgress(saved,win(c));
  assert.equal(tomorrow.dailyBest.date,c.dailyDate);
  assert.strictEqual(recordJourneyProgress(tomorrow,won),tomorrow);
});

test('challenge spending, wild consumption, summons and victories leave campaign progress intact',()=>{
  const {progress}=levelPreview('?level=3',87);
  for(const mode of ['daily','endless']){
    let run=startChallenge(mode,'reaper',12345);
    run=enter(stepJourney(run,{type:'REROLL_RELICS'}));
    assert.ok(journeyGoldBalance(run)<1500);
    run=stepJourney(run,{type:'USE_WILD',wildId:'shield'});
    assert.equal(journeyWildBalance(run).shield,0);
    run=stepJourney(run,{type:'PLAY',action:{type:'steer',index:0}});
    run=stepJourney(run,{type:'PLAY',action:{type:'summon'}});
    assert.equal(run.encounter.engineState.deal.summonedRoyals.length,1);
    run=clear(enter(clear(enter(clear(run)))));
    assert.equal(run.phase,'won');
    const paid=recordJourneyGold(progress,run);
    const saved=recordJourneyProgress(paid,run);
    for(const key of Object.keys(progress).filter(k=>k!=='discoveredRelicIds'))
      assert.deepEqual(saved[key],progress[key],key);
    assert.deepEqual(saved.discoveredRelicIds,run.relicIds);
    assert.strictEqual(recordJourneyGold(saved,run),saved);
    const campaign=resetJourneyAtLevel(saved,restore(run),3,888);
    assert.equal(journeyGoldBalance(campaign.run),progress.lifetimeGold);
    assert.deepEqual(journeyWildBalance(campaign.run),progress.wildInventory);
    assert.equal(campaign.run.mode,'campaign');
  }
});

test('endless waves carry score and wallet, allow a six-slot sacrifice and restart on harder targets',()=>{
  const next=(run,discardId)=>stepJourney(run,{type:'CONTINUE_ENDLESS',discardId});
  const first=win(startChallenge('endless','oracle',441));
  assert.equal(first.relicIds.length,3);
  assert.strictEqual(next(first,first.relicIds[0]),first);
  const second=next(restore(first));
  assert.equal(second.wave,2);
  assert.equal(second.runId,first.runId,'an endless run does not double-count discoveries each wave');
  assert.equal(second.heroId,'oracle');
  assert.deepEqual(second.relicIds,first.relicIds);
  assert.equal(journeyGoldBalance(second),journeyGoldBalance(first));
  assert.equal(journeyRunScore(second),journeyRunScore(first));
  assert.equal(second.treasuryEvents.length,0);
  assert.notEqual(second.runSeed,first.runSeed);
  const full=win(second);
  assert.equal(full.relicIds.length,6);
  assert.equal(new Set(full.relicIds).size,6);
  assert.strictEqual(next(full,'unknown'),full);
  const retained=next(full);
  assert.deepEqual(retained.offeredRelicIds,[]);
  assert.equal(journeyRerollPrice(retained),0);
  const swap=next(full,full.relicIds[0]);
  assert.deepEqual(swap.relicIds,full.relicIds.slice(1));
  assert.equal(swap.offeredRelicIds.length,3);
  assert.ok(swap.offeredRelicIds.every(id=>!full.relicIds.includes(id)));
  let wave=win(swap);
  assert.equal(wave.relicIds.length,6);
  const cycle=CAMPAIGN_LEVELS.length-5;
  for(let i=4;i<=cycle+1;i++)wave=win(next(restore(wave)));
  assert.equal(wave.levelNumber,first.levelNumber);
  assert.equal(wave.completedEncounters[0].target,Math.round(gateGoal(6,0)*(1+.12*cycle)));
  assert.equal(journeyGoldBalance(wave),1500+journeyRunScore(wave));
  const saved=recordJourneyProgress(EMPTY_JOURNEY_PROGRESS,wave);
  assert.equal(saved.endlessGates,3*(cycle+1));
  assert.equal(saved.endlessBest,journeyRunScore(wave));
  assert.strictEqual(recordJourneyProgress(saved,first),saved);
});

test('draft offers enforce progression, loadout, Epic limits, synergy and no duplicates',()=>{
  const full=startJourney(591,1800,30,['J','Q','K'],{campaign:true,shopBeforeFirstGate:true});
  const first=draftPool(full);
  assert.ok(first.every(r=>r.rarity!=='epic'));
  assert.equal(draftPool({...full,shopForGate:2}).length,30);
  const noRoyal=draftPool({...full,shopForGate:2,equippedRoyals:[]});
  assert.ok(noRoyal.every(r=>r.archetype!=='royalist'));
  const onlyJack=draftPool({...full,shopForGate:2,equippedRoyals:['J']});
  assert.ok(onlyJack.some(r=>r.id==='jacks_lantern'));
  assert.ok(!onlyJack.some(r=>['herald','queens_gambit','eternal_crown'].includes(r.id)));
  const epic=draftPool({...full,shopForGate:2,relicIds:['heart_of_the_furnace']});
  assert.ok(epic.every(r=>r.rarity!=='epic'));
  for(let level=2;level<=12;level++){
    const {run}=levelPreview('?level='+level,8);
    assert.ok(draftPool(run).every(r=>r.level<=level));
  }
  for(let seed=0;seed<80;seed++){
    const draft={...full,runSeed:seed,shopForGate:2,relicIds:['twin_blades']};
    const offers=offerJourneyRelics(draft);
    assert.equal(new Set(offers).size,3);
    assert.ok(!offers.includes('twin_blades'));
    assert.ok(offers.some(id=>linkedRelic(id,draft.relicIds)));
    assert.ok(offers.some(id=>!linkedRelic(id,draft.relicIds)));
    assert.ok(offers.every(id=>LAST_FLAME_RELICS[id]));
  }
});

test('rerolls never charge for the same selection, preserve the deck, settle once, and reset each gate',()=>{
  const draft=startJourney(875,1000,12,['J','Q','K'],{campaign:true,shopBeforeFirstGate:true});
  const reroll=run=>stepJourney(run,{type:'REROLL_RELICS'});
  const a=journeyRerollPrice(draft);
  assert.equal(a,110);
  assert.equal(journeyRerollPrice(levelPreview('?level=4',807).run),0);
  const poor={...draft,goldStart:a-1};
  assert.strictEqual(reroll(poor),poor);
  const one=reroll(draft);
  assert.deepEqual(one.offeredRelicIds,offerJourneyRelics(restore(one)));
  assert.ok(one.offeredRelicIds.every(id=>!draft.offeredRelicIds.includes(id)));
  const b=journeyRerollPrice(one);
  assert.equal(b,220);
  const two=reroll(restore(one));
  assert.equal(journeyRerollPrice(two),0);
  assert.equal(new Set([...draft.offeredRelicIds,...one.offeredRelicIds,...two.offeredRelicIds]).size,9);
  assert.strictEqual(reroll(two),two);
  assert.equal(journeyGoldBalance(two),1000-a-b);
  const saved=recordJourneyGold({...EMPTY_JOURNEY_PROGRESS,lifetimeGold:1000},two);
  assert.equal(saved.lifetimeGold,1000-a-b);
  assert.strictEqual(recordJourneyGold(saved,restore(two)),saved);
  const playing=enter(two);
  assert.deepEqual(playing.encounter.engineState.deal.deck,enter(draft).encounter.engineState.deal.deck);
  const shop2=clear(playing);
  assert.equal(shop2.rerollCount,0);
  assert.equal(journeyRerollPrice(shop2),130);
});

test('Mirror Shard uses no tactic charge and cannot reverse a Royal or be repeated in one gate',()=>{
  const base=startJourney(70,100,12,['J']);
  const run={...base,relicIds:['mirror_shard','devils_bargain']};
  assert.equal(journeyRules(run).snapLimit,7);
  assert.ok(journeyCanMirror(run));
  const bad={...run,encounter:{...run.encounter,engineState:{...run.encounter.engineState,deal:{
    ...run.encounter.engineState.deal,hand:[40,0]}}}};
  assert.strictEqual(stepJourney(bad,{type:'MIRROR',index:0}),bad);
  const card=run.encounter.engineState.deal.hand[0];
  const played=stepJourney(run,{type:'USE_WILD',wildId:'mirror_shard',index:0});
  assert.equal(played.encounter.engineState.lastAction.to,-signed(card));
  assert.equal(played.encounter.relicUses.mirror_shard,1);
  assert.equal(played.wildEvents.length,0);
  assert.equal(played.wildUsedIds.length,0);
  assert.ok(!journeyCanMirror(played));
  assert.strictEqual(stepJourney(played,{type:'MIRROR',index:1}),played);
  assert.ok(journeyCanMirror(stepJourney(clear(restore(played)),{type:'SKIP_RELIC'})));
});

test('legacy gate-only saves keep active relics and existing spending on migration',()=>{
  const legacy={...startJourney(444,2400,8,['J'],{campaign:true}),relicIds:['vault_seal'],
    purchasedRelicIds:['vault_seal'],goldSpent:200,treasuryEvents:[{id:'paid',amount:-200}]};
  for(const key of ['mode','heroId','wave','rerollCount','previousOffer'])delete legacy[key];
  const migrated=restore(legacy);
  assert.equal(migrated.mode,'campaign');
  assert.equal(migrated.heroId,'warden');
  assert.equal(journeyGoldBalance(migrated),2200);
  assert.deepEqual(clear(migrated).relicIds,['vault_seal']);
  assert.equal(isValidJourney({...migrated,rerollCount:3}),false);
});

test('every Codex trio is attainable via a free late-campaign draft without rerolls',()=>{
  const run=startJourney(1,0,CAMPAIGN_LEVELS.length,['J','Q','K'],
    {campaign:true,shopBeforeFirstGate:true});
  for(const build of builds){
    let unlocked=false;
    for(let seed=1;seed<=500&&!unlocked;seed++){
      const draft={...run,runSeed:seed,relicIds:[]};
      for(let gate=0;gate<3;gate++){
        draft.shopForGate=gate;
        const item=offerJourneyRelics(draft).find(id=>build.ids.includes(id));
        if(!item)break;
        draft.relicIds.push(item);
      }
      unlocked=chronicle(EMPTY_JOURNEY_PROGRESS,draft,100)?.codex?.found.includes(build.name);
    }
    assert.ok(unlocked,build.name);
  }
});
