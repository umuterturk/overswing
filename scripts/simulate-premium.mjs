// node scripts/simulate-premium.mjs [samples] [first seed] [campaign|builds|economy|challenges|triples|drafts]
// No I/O except the report on stdout. Each action passes through the actual journey.
// Seeds are matched across policies. Bots make no hidden-deck reads or target changes and never
// reroll after seeing a deck. Triple stress fixtures deliberately skip drafting.
import {builds as codexBuilds} from '../src/premium/codex.js';
import assert from 'node:assert/strict';
import {seeded,signed,overswingPayout} from '../src/external/engines.js';
import {CAMPAIGN_LEVELS} from '../src/external/overswingCampaign.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from '../src/external/overswingJourneyContent.js';
import {ROYAL_PRICES,ROYAL_MARKET_LEVEL,ROYAL_REWARD_LEVEL} from '../src/external/overswingRoyals.js';
import * as J from '../src/external/overswingJourney.js';
import {styles,strategyCommand} from './strategies.mjs';

const n=Number(process.argv[2]??96), first=Number(process.argv[3]??27001), section=process.argv[4];
const sections=['campaign','builds','economy','challenges','triples','drafts'];
assert(Number.isSafeInteger(n)&&n>=1&&Number.isSafeInteger(first)&&first>=0);
assert(!section||sections.includes(section));
const emit=console.log;
const pct=(x,count=n)=>count?(x/count*100).toFixed(1)+'%':'—';
const mean=xs=>xs.length?(xs.reduce((a,b)=>a+b,0)/xs.length).toFixed(1):'—';
const median=xs=>{
  if(!xs.length)return '—';
  const sorted=xs.slice().sort((a,b)=>a-b),i=sorted.length>>1;
  return (sorted[i]+sorted[(sorted.length-1)>>1])/2;
};
const row=(...cells)=>emit('| '+cells.join(' | ')+' |');
function header(...cells){row(...cells);row(...cells.map(()=> '---'));}
const focus={flip:'berserker',swing:'duelist',cautious:'treasurer',adaptive:'duelist'};
// An Alchemist can deliberately reset a low-value pot, then force a crossing
// using only cards in hand. Require a visible pair after the reset.
function setupSun(run){
  const s=run.encounter.engineState,d=s.deal;
  const rules=J.journeyRules(run),limit=rules.snapLimit||10;
  const r=d.relicState||{};
  if(r.sunUsed||(!r.sun&&overswingPayout(s,rules)>=100))return null;
  const zero=d.hand.findIndex(id=>id<40&&signed(id)===-d.S);
  const armed=r.sun&&d.S===0;
  if(!armed&&(r.sun||zero<0))return null;
  const i=d.hand.findIndex((card,i)=>{
    if(i===zero||card>=40||Math.abs(signed(card))>limit)return false;
    const x=signed(card);
    return d.hand.some((other,j)=>j!==zero&&other<40&&(x+signed(other))*x<0&&Math.abs(x+signed(other))<=limit);
  });
  return i<0?null:{type:'PLAY',action:{type:'steer',index:armed?i:zero}};
}
function choose(run,style,rng,reroll){
  if(run.phase==='choosing_relic'&&!run.trialRelic&&!run.wildRewardAvailable){
    const offers=run.offeredRelicIds;
    if(!offers.length)return {type:'SKIP_RELIC'};
    if(style==='random')return {type:'BUY_RELIC',relicId:offers[Math.floor(rng()*offers.length)]};
    const match=id=>LAST_FLAME_RELICS[id].archetype===focus[style];
    if(reroll&&!offers.some(match)&&!run.rerollCount){
      const price=J.journeyRerollPrice(run);
      if(price&&J.journeyGoldBalance(run)>=price+1500)return {type:'REROLL_RELICS'};
    }
    const strength=id=>3*Number(match(id))+({common:0,rare:1,epic:2}[LAST_FLAME_RELICS[id].rarity]??0);
    return {type:'BUY_RELIC',relicId:offers.slice().sort((a,b)=>strength(b)-strength(a))[0]};
  }
  const expert=style==='alchemist';
  const cmd=strategyCommand(run,expert?'adaptive':style,rng,true);
  if(expert&&cmd.action?.type!=='bank'){
    const setup=setupSun(run);
    if(setup)return setup;
  }
  if(style!=='random'&&run.phase==='playing'&&run.relicIds.includes('mirror_shard')&&
    (cmd.action?.type==='flip'||cmd.wildId==='polarity')&&J.journeyCanMirror(run)){
    const {S,hand}=run.encounter.engineState.deal,limit=J.journeyRules(run).snapLimit||10;
    const index=hand.findIndex(id=>id<40&&S*(S-signed(id))<0&&Math.abs(S-signed(id))<=limit);
    if(index>=0)return {type:'MIRROR',index};
  }
  return cmd;
}
function play(run,style,{retry=false,reroll=false,exhaust=false}={}){
  let stream,rng,fees=0,retries=0,rerolls=0,plays=0;
  for(let step=0;step<1000;step++){
    if(['won','lost'].includes(run.phase)||(!retry&&run.phase==='retry_offer'))
      return {run,fees,retries,rerolls,plays};
    const key=(run.shopForGate??run.encounterIndex)+'/'+run.retryCount;
    if(stream!==key){stream=key;rng=seeded(J.journeySeed(run.runSeed,key,'policy'));}
    let cmd;
    if(run.phase==='retry_offer')cmd={type:J.journeyCanRetry(run)?'BUY_RETRY':'ACCEPT_DEFEAT'};
    else if(!exhaust&&J.canFinishGate(run))cmd={type:'FINISH_GATE'};
    else cmd=choose(run,style,rng,reroll);
    const next=J.stepJourney(run,cmd);
    if(next===run)throw Error(JSON.stringify({level:run.levelNumber,seed:run.runSeed,style,key,phase:run.phase,cmd}));
    if(['PLAY','USE_WILD','MIRROR'].includes(cmd.type))plays++;
    if(cmd.type==='REROLL_RELICS')rerolls+=J.journeyGoldBalance(run)-J.journeyGoldBalance(next);
    if(cmd.type==='BUY_RETRY')retries+=J.journeyGoldBalance(run)-J.journeyGoldBalance(next);
    if(next.completedEncounters.length>run.completedEncounters.length)
      fees+=next.completedEncounters.at(-1).summonFee||0;
    run=next;
  }
  throw Error('Move limit '+run.runSeed);
}
function campaign(){
  emit('## Three-gate first attempts\n');
  emit('Warden is the default hero. Each cell shows the percentage of '+n+' preview runs clearing all three gates without a retry. Each new level gets its expected free Royals and stocked introductory tactics. No early Royal purchases or paid rerolls. The last column counts boss victories out of boss attempts for Adaptive.\n');
  header('Level',...styles,'Adaptive boss');
  for(const {number:level} of CAMPAIGN_LEVELS){
    let boss;
    const rates=styles.map(style=>{
      let won=0,reached=0;
      for(let seed=first;seed<first+n;seed++){
        const run=level===1?J.startOpening(seed):J.levelPreview('?level='+level,seed).run;
        const end=play(run,style).run;
        if(end.encounterIndex===2)reached++;
        if(end.phase==='won')won++;
      }
      if(style==='adaptive')boss=won+'/'+reached;
      return pct(won);
    });
    row(level,...rates,boss);
  }
  emit();
}

// Reach the boss with an identical deck, Royal loadout and no stocked tactics for
// every build. Generate the encounter through the real gate entry path.
function boss(level,seed,heroId,relicIds){
  const run=J.startJourney(seed,5000,level,['J','Q','K'],{campaign:true,scoringVersion:1,heroId});
  const boss=J.stepJourney({...run,phase:'choosing_relic',shopForGate:2},{type:'SKIP_RELIC'});
  assert(boss.phase==='playing'&&boss.encounterIndex===2);
  return {...boss,relicIds};
}
function evaluate(level,seed,heroId,relicIds,style){
  const start=boss(level,seed,heroId,relicIds);
  assert.equal(start.heroId,heroId);
  const end=play(start,style,{exhaust:true}).run;
  const {passed,finalScore}=end.completedEncounters.at(-1);
  assert(Number.isSafeInteger(finalScore)&&finalScore>=0);
  assert.equal(end.phase==='won',passed);
  const d=end.encounter.engineState.deal;
  const cards=[...d.hand,...d.pot,...d.discard,...d.royalQueue,...d.deck.slice(d.pos)];
  assert.equal(cards.length,43);
  assert.equal(new Set(cards).size,43);
  return {passed,finalScore,used:Object.keys(end.encounter.relicUses)};
}

const builds={
  Bare:[],
  Berserker:['bloodlust','burning_fuse','heart_of_the_furnace'],
  Duelist:['twin_blades','sharpened_edge','executioners_rhythm'],
  Treasurer:['vault_seal','compound_interest','golden_idol'],
  Necromancer:['ashen_remains','vengeful_spirit','phoenix_heart'],
  Royalist:['herald','eternal_crown','royal_bloodline'],
  Alchemist:['hollow_bell','philosophers_stone','the_black_sun'],
  'Alchemist with setup':['hollow_bell','philosophers_stone','the_black_sun'],
};
function compareBuilds(){
  emit('## Controlled boss encounters\n');
  emit('The table reports median banked scores and clear rates. The same seeds and Adaptive policy face the final boss with all Royals and no tactics. The bot plays the whole deck or until the engine ends the gate. Each hand-picked build starts fully equipped to isolate its effects independent of draft rarity. The last row replaces low-value plays with intentional exact-zero landings when a follow-up crossing is visible in hand. The fixed policy can undervalue specialized builds.\n');
  header('Build','Relics','Warden median','Oracle median','Reaper median','Warden clears','Oracle clears','Reaper clears');
  for(const [name,ids] of Object.entries(builds)){
    ids.forEach(id=>assert(LAST_FLAME_RELICS[id],id));
    const byHero=['warden','oracle','reaper'].map(id=>{
      const runs=Array.from({length:n},(_,i)=>evaluate(CAMPAIGN_LEVELS.length,first+i,id,ids,name.endsWith('setup')?'alchemist':'adaptive'));
      return [median(runs.map(r=>r.finalScore)),pct(runs.filter(r=>r.passed).length)];
    });
    row(name,ids.map(id=>LAST_FLAME_RELICS[id].title).join(', ')||'None',...byHero.map(pair=>pair[0]),...byHero.map(pair=>pair[1]));
  }
  emit();
}
function stress(){
  emit('## Three-relic compatibility sweep\n');
  const ids=LAST_FLAME.relics.map(r=>r.id);
  let sets=0,legal=0,max=0;
  const triggered=new Set();
  const probes=styles;
  for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++)for(let k=j+1;k<ids.length;k++){
    const triple=[ids[i],ids[j],ids[k]];
    if(triple.filter(id=>LAST_FLAME_RELICS[id].rarity==='epic').length<=1)legal++;
    for(const [offset,style] of probes.entries()){
      const result=evaluate(CAMPAIGN_LEVELS.length,first+offset,'warden',triple,style);
      max=Math.max(max,result.finalScore);
      result.used.forEach(id=>triggered.add(id));
    }
    sets++;
  }
  const missing=ids.filter(id=>!triggered.has(id));
  emit('Tested all '+sets+' distinct triples including '+legal+' with at most one Epic. Each triple saw one final boss seed per policy for '+(sets*probes.length)+' total encounters. Every gate resolved with a nonnegative safe integer score and conserved all 43 cards. The engine recorded triggers for '+triggered.size+' of '+ids.length+' relics. The maximum was '+max+'. This smoke test exercises even combinations excluded from campaign drafts. Five observations per triple cannot rank or establish balance.\n');
  if(missing.length){
    const checks=[];
    for(const id of missing){
      let found;
      for(let i=0;i<n&&!found;i++)for(const style of probes){
        const seed=first+probes.length+i;
        if(evaluate(CAMPAIGN_LEVELS.length,seed,'warden',[id],style).used.includes(id)){
          found=style+' on seed '+seed;
          break;
        }
      }
      checks.push(LAST_FLAME_RELICS[id].title+' ('+(found||'unobserved')+')');
    }
    emit('For relics with no recorded trigger in the triple sweep, additional single-relic probes found these first activations. '+checks.join(', ')+'.\n');
  }
}
// Keep the initial seed and successive offers intact. Assume earlier gates
// were cleared so viability of the draft is independent of card-playing skill.
function draftContains(seed,target,refresh){
  let run=J.startJourney(seed,10000,CAMPAIGN_LEVELS.length,['J','Q','K'],{campaign:true,scoringVersion:1});
  for(let gate=0;gate<3;gate++){
    run={...run,phase:'choosing_relic',shopForGate:gate};
    run.offeredRelicIds=J.offerJourneyRelics(run);
    while(!run.offeredRelicIds.some(id=>target.includes(id))){
      if(!refresh||!J.journeyRerollPrice(run))return false;
      const updated=J.stepJourney(run,{type:'REROLL_RELICS'});
      assert.notEqual(updated,run);
      run=updated;
    }
    const relicId=run.offeredRelicIds.find(id=>target.includes(id));
    run=J.stepJourney(run,{type:'BUY_RELIC',relicId});
    assert.equal(run.phase,'playing');
  }
  assert(target.every(id=>run.relicIds.includes(id)));
  return true;
}
function drafts(){
  const count=n*8;
  emit('## Codex discoverability\n');
  emit('Each target uses '+count+' shared seeds at level '+CAMPAIGN_LEVELS.length+' with every Royal equipped. The selector takes the first matching offer and refreshes only when no match is present. These probabilities assume the player reaches all three drafts with 10,000 starting Gold. The probe isolates offers and skips card play. A campaign can grant many chances to discover the same trio.\n');
  header('Target','No refresh','Up to two per gate');
  for(const build of codexBuilds){
    const percentages=[false,true].map(refresh=>{
      let successes=0;
      for(let i=0;i<count;i++)if(draftContains(first+i,build.ids,refresh))successes++;
      return pct(successes,count);
    });
    row(build.name,...percentages);
  }
}

function challenges(){
  emit('## Challenges\n');
  const start=Date.UTC(2026,11,22);
  emit('Simulated '+n+' consecutive UTC dailies from '+new Date(start).toISOString().slice(0,10)+' and '+n+' Warden endless runs. No paid retries. Endless tests stop at the first missed gate or ten completed waves. Each result was checked for a correct local record, an unchanged campaign wallet, tactics inventory and cleared level list. Endless bots keep their six relics.\n');
  header('Style','Daily clears','Median endless gates','Endless best gates','Six relics reached');
  function checked(run,style){
    const result=play(run,style).run;
    const end=result.phase==='retry_offer'?J.stepJourney(result,{type:'ACCEPT_DEFEAT'}):result;
    const old=J.EMPTY_JOURNEY_PROGRESS;
    const profile=J.recordJourneyProgress(J.recordJourneyGold(old,end),end);
    assert.equal(profile.lifetimeGold,old.lifetimeGold);
    assert.deepEqual(profile.clearedChapterIds,old.clearedChapterIds);
    assert.deepEqual(profile.wildInventory,old.wildInventory);
    if(end.mode==='daily'){
      assert.equal(profile.dailyBest.date,end.dailyDate);
      assert.equal(profile.dailyBest.won,end.phase==='won');
      assert.equal(profile.dailyBest.score,Math.max(0,J.journeyRunScore(end)));
    }else{
      const passed=end.completedEncounters.filter(e=>e.passed).length;
      assert.equal(profile.endlessGates??0,3*(end.wave-1)+passed);
      assert.equal(profile.endlessBest??0,Math.max(0,J.journeyRunScore(end)));
    }
    assert(end.relicIds.length<=6&&new Set(end.relicIds).size===end.relicIds.length);
    return end;
  }
  for(const style of ['flip','swing','adaptive']){
    let wins=0,full=0;
    const counts=[];
    for(let i=0;i<n;i++){
      if(checked(J.startChallenge('daily','warden',start+i*86400000),style).phase==='won')wins++;
      let run=J.startChallenge('endless','warden',first+i);
      for(;;){
        run=checked(run,style);
        if(run.phase!=='won'||run.wave>=10)break;
        const next=J.stepJourney(run,{type:'CONTINUE_ENDLESS'});
        assert.equal(next.wave,run.wave+1);
        assert.deepEqual(next.relicIds,run.relicIds);
        run=next;
      }
      if(run.relicIds.length===6)full++;
      counts.push(3*(run.wave-1)+run.completedEncounters.filter(e=>e.passed).length);
    }
    row(style,pct(wins),median(counts),Math.max(...counts),pct(full));
  }
  emit();
}

function economy(){
  emit('## Persistent economy\n');
  emit('Each policy uses Warden and starts after the scripted opening. It buys early Royals when it can keep 1,500 Gold, pays for retries while affordable and restarts a failed level up to five times. Reroll users refresh once when no focused relic is offered and they can retain 1,500 Gold. Totals include failed campaigns. Each wallet median includes only runs that reached that checkpoint. No extra tactics or deck reveals are bought. Median plays counts card actions, BANK, SUMMON and tactic plays from level 2 onward for finishers, including their retries.\n');
  header('Style','Rerolls','Finishes','Mean last level reached','Mean summon fees','Mean retry spend','Mean refresh spend','Median after L12','Median final Gold','Median plays');
  for(const style of ['adaptive','swing','flip','cautious'])for(const reroll of [false,true]){
    const group=Array.from({length:n},(_,i)=>{
      let profile=J.levelPreview('?level=2',first).progress;
      const stats={fees:0,retries:0,rerolls:0,plays:0};
      for(let level=2;level<=CAMPAIGN_LEVELS.length;level++){
        for(const rank of ['Q','K'])if(level>=ROYAL_MARKET_LEVEL[rank]&&level<=ROYAL_REWARD_LEVEL[rank]&&
          !profile.ownedRoyalIds.includes(rank)&&profile.lifetimeGold>=ROYAL_PRICES[rank]+1500)
          profile=J.buyRoyal(profile,rank);
        for(let attempt=0;attempt<6;attempt++){
          const seed=(first+i)*1000+10*level+attempt;
          const start=J.resetJourneyAtLevel(profile,null,level,seed).run;
          const result=play(start,style,{retry:true,reroll});
          for(const key of ['fees','retries','rerolls','plays'])stats[key]+=result[key];
          const {run}=result;
          profile=J.recordJourneyProgress(J.recordJourneyGold(profile,run),run);
          assert.equal(profile.lifetimeGold,J.journeyGoldBalance(run),'Ledger mismatch '+seed);
          if(run.phase==='won'){
            if(level===12)stats.firstTwelve=profile.lifetimeGold;
            break;
          }
          if(attempt===5)return {...stats,level};
        }
      }
      return {...stats,level:CAMPAIGN_LEVELS.length,ending:profile.lifetimeGold};
    });
    const ending=group.map(r=>r.ending).filter(Number.isFinite);
    row(style,reroll?'Yes':'No',ending.length+'/'+n,...['level','fees','retries','rerolls'].map(key=>mean(group.map(r=>r[key]))),median(group.map(r=>r.firstTwelve).filter(Number.isFinite)),median(ending),median(group.filter(r=>r.ending!==undefined).map(r=>r.plays)));
  }
  emit();
}

emit('# Overswing campaign playtest with deterministic bots\n');
emit('Reproduce with `node scripts/simulate-premium.mjs '+n+' '+first+(section?' '+section:'')+'`. The report uses production journey actions and isolated fixtures. These are simulated decisions. No player analytics were used. A rate measured across '+n+' runs can have approximately ±'+(98/Math.sqrt(n)).toFixed(1)+' percentage points of sampling uncertainty at 95% confidence near 50%.\n');
emit('Random samples legal moves. Flip favors blind draws, Cautious banks around 120, Swing favors long crossings and banks around 740, Adaptive seeks a follow-up crossing and banks around 1,000. Deliberate bots bank when the preview would reach the current goal, which a boss can still move. Drafts favor Duelist for Swing and Adaptive, Berserker for Flip, Treasurer for Cautious, then rarity. Random picks uniformly. See `scripts/strategies.mjs` for card decisions.\n');
for(const [part,run] of Object.entries({campaign,builds:compareBuilds,economy,challenges,triples:stress,drafts}))if(!section||part===section)run();
