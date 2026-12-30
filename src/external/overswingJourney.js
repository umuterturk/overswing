import {stageRules,targetFor,bonus,heroCost,relicCost,summonCost,gateGold,missionFor,trackMission,missionReward} from './campaignBalance.js';
import {LAST_FLAME_RELICS} from './overswingJourneyContent.js';
import {chronicle} from '../premium/codex.js';
import {comboLevel,goalFactor} from './overswingCombos.js';
import {bossConfig,campaignCurse,targetPercent,clockExpired,curseDeal} from './overswingCurses.js';
import {resolveEncounter,encounterRules} from './overswingEncounters.js';
import {draftPool,draftOffers} from './overswingDraft.js';
import {recoveryDeck,recoveryTier} from '../forge/deals.js';
import {campaignGoal,bossPenalty} from './overswingCampaign.js';
import {openingGoal,openingDeal,openingRules,openingActions} from '../forge/opening.js';
import {newOverswing,overswingActions,stepOverswing,overswingFinal,overswingPayout,burnHandCard,handRefillCount} from './engines.js';
import {LAST_FLAME} from './overswingJourneyContent.js';
import {ROYAL_NAMES,ROYAL_REWARD_LEVEL,royalCardsForLoadout,ROYAL_PRICES,royalRank} from './overswingRoyals.js';
import {campaignLevel,campaignNextLevel,CAMPAIGN_LEVELS} from './overswingCampaign.js';
import {WILD_IDS,wildInventory,wildBalance,shuffleWildHand} from './overswingWilds.js';

export const JOURNEY_SCHEMA=5;
export const JOURNEY_PHASES=['playing','choosing_relic','choosing_wild','retry_offer','won','lost','abandoned'];
const REROLL_RATES=[.15,.30];
const CHALLENGE_GOLD=1500;
const isChallenge=run=>run.mode==='daily'||run.mode==='endless';
export const SUMMON_FEES=Object.freeze([0,75,125]);
// Paid Royals reduce a summon slot regardless of the shuffled Royal order.
// Free unlocks and pre-existing saves without a purchase record use base fees.
export const MARKET_FEES=Object.freeze({Q:25,K:50});
export function summonFees(state){
  const paid=state?.purchasedRoyals;
  return [0,paid?.includes('Q')?MARKET_FEES.Q:SUMMON_FEES[1],
    paid?.includes('K')?MARKET_FEES.K:SUMMON_FEES[2]];
}
export const SUMMON_PROTECTION=2000;
export const RETRY_PRICE_RATES=Object.freeze([1,1.5,2]);
const BASE_RELIC_RULES={maxConsecutiveSummons:1,steerNoncrossPenalty:1,flipCrossJackpotGain:1,
  bankCapacityLoss:1,steerCrossSwingBonus:0};

// Stable independent streams for decks and reward offers.
export function journeySeed(runSeed,index,stream){
  let h=2166136261>>>0;
  for(const c of String(runSeed)+'|'+index+'|'+stream){
    h^=c.charCodeAt(0);h=Math.imul(h,16777619)>>>0;
  }
  h^=h>>>16;h=Math.imul(h,0x7feb352d)>>>0;
  h^=h>>>15;h=Math.imul(h,0x846ca68b)>>>0;
  return (h^(h>>>16))>>>0;
}
function drawRandom(seed){
  let value=seed>>>0;
  return ()=>{
    value=(value+0x6D2B79F5)>>>0;
    let t=value;t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
export function gateGoal(level,index){
  return campaignGoal(level,index)??Math.round(LAST_FLAME.encounters[index].target*campaignLevel(level).targetScale);
}
// Market quotes remain denominated in ordinary, pre-combo gold.
function priceBasis(run,index){
  const scale=targetPercent(run,index);
  const base=Math.round(gateGoal(run.levelNumber,index)*scale/100);
  return run.mode==='endless'?Math.round(base*(1+.12*(run.wave-1))):base;
}
export function journeyGateGoal(run,index){
  if(run.opening)return run.encounterIndex===index ? run.encounter.effectiveTarget : openingGoal(index);
  if(run.balance71)return targetFor(run.levelNumber,index,run.gateLosses?.[index]);
  const level=comboLevel(run);
  const base=priceBasis(run,index);
  if(!level)return base;
  const losses=run.gateLosses?.[index]||0;
  const ceiling=level>=16&&losses>0 ?
    Math.round(gateGoal(level,index)*(losses>=4 ? .68 : losses>=2 ? .77 : .90)) : Infinity;
  return Math.round(Math.min(ceiling,base)*goalFactor(level,index));
}
function dealFor(run,index){
  const {runSeed,equippedRoyals,levelNumber,royalSeed}=run;
  const losses=run.gateLosses?.[index]||0;
  const tier=run.balance71&&losses===1?0:recoveryTier(levelNumber,losses);
  const seed=journeySeed(runSeed,index,(run.balance71?losses:tier)?'recovery:'+losses:'deck');
  const config=LAST_FLAME.encounters[index],level=run.balance71?{rules:stageRules[levelNumber]}:campaignLevel(levelNumber);
  const royals=royalCardsForLoadout(equippedRoyals,royalSeed);
  // The deck is immutable for the attempt. Royal order has a separate seed.
  const state=newOverswing({
    seed,mode:'short',royals,deckOverride:recoveryDeck(seed,levelNumber,level.rules.maxHandSize||8,tier,level.rules.snapLimit||10),
    initialHandSize:level.rules.maxHandSize||8
  });
  if(run.balance71)Object.assign(state.deal,{multiplierCap:12,bellCount:0});
  return {recoveryTier:tier,encounterId:config.id,engineState:curseDeal(state,bossConfig(run,index)),effectiveTarget:journeyGateGoal(run,index),
  snapCount:0,relicUses:{}};
}
// One new lesson per level. Keep 5 free for practice before the Scout.
const relicLevels={vault_seal:3,swing_coil:4,steady_hand:9};
const wildLevels={shield:8,shuffle:12,polarity:17};
export const unlockedWilds=level=>WILD_IDS.filter(id=>level>=wildLevels[id]);
const starterId=(level,mastered=false)=>(mastered?'wild-choice:':'wild-intro:')+level;
export function starterOptions(level,mastered=false){
  if(mastered&&level>=17)return WILD_IDS;
  return WILD_IDS.filter(id=>wildLevels[id]===level);
}
export function offerJourneyRelics(run){
  const gateIndex=run.shopForGate??run.encounterIndex+1;
  const random=drawRandom(journeySeed(run.runSeed,gateIndex,'draft:'+(run.rerollCount||0)));
  return draftOffers(run,random);
}

export function startJourney(runSeed=Date.now(),goldBalance=0,levelNumber=1,equippedRoyals=[],options={}){
  if(!Number.isSafeInteger(runSeed)||runSeed<0)throw new TypeError('Invalid run seed');
  if(!campaignLevel(levelNumber))throw new RangeError('Invalid campaign level');
  if(!Number.isSafeInteger(goldBalance)||goldBalance<0)throw new RangeError('Invalid Gold balance');
  if(!Array.isArray(equippedRoyals)||equippedRoyals.length>3||
     new Set(equippedRoyals).size!==equippedRoyals.length||
     equippedRoyals.some(id=>!ROYAL_NAMES.includes(id)))
    throw new TypeError('Invalid Royal loadout');
  const seed=runSeed,royalSeed=journeySeed(seed,0,'royals'),loadout=equippedRoyals.slice();
  const inventory=wildInventory(options.wildInventory);
  const initialShop=options.shopBeforeFirstGate===true;
  const gateLosses=LAST_FLAME.encounters.map((_,i)=>{
    const n=options.gateLosses?.[i];
    return Number.isSafeInteger(n)&&n>0?n:0;
  });
  const curse=options.balance71?null:campaignCurse(levelNumber,options);
  const draft={...(options.balance71?{...options.ledger,balance71:true}:{}),...(options.scoringVersion===1?{scoringVersion:1}:{}),...(curse?{bossConfig:{...curse}}:{}),gateLosses,campaign:!!options.campaign,mastered:!!options.mastered,
    heroId:options.heroId||'warden',mode:options.mode||'campaign',wave:options.wave||1,
    rerollCount:0,previousOffer:[],
    schemaVersion:JOURNEY_SCHEMA,contentPackId:LAST_FLAME.id,
    contentVersion:LAST_FLAME.version,runId:'last-flame-'+seed.toString(36),
    runSeed:seed,royalSeed,equippedRoyals:loadout,levelNumber,goldSpent:0,retryGoldSpent:0,
    goldStart:goldBalance,treasuryEvents:[],retryCount:0,
    wildInventoryStart:inventory,wildPurchases:{...options.wildPurchases},wildEvents:[],wildUsedIds:[],wildShieldArmed:false,
    wildRewardAvailable:false,wildRewardId:null,
    phase:initialShop?'choosing_relic':'playing',
    encounterIndex:0,relicIds:[],purchasedRelicIds:[],
    shopForGate:initialShop?0:null,
    offeredRelicIds:[],completedEncounters:[]};
  draft.encounter=dealFor(draft,0);
  return initialShop?{...draft,offeredRelicIds:offerJourneyRelics(draft)}:draft;
}
// A challenge never draws from the campaign wallet or inventory. Use a
// UTC day for reproducible deals across devices and between attempts.
export function startChallenge(mode,heroId='warden',seed=Date.now()){
  if(!['daily','endless'].includes(mode))throw new RangeError('Unknown challenge mode');
  const daily=mode==='daily';
  const dailyDate=daily?new Date(seed).toISOString().slice(0,10):null;
  const runSeed=daily?journeySeed(dailyDate,0,'daily'):seed;
  const level=daily?6+journeySeed(runSeed,0,'stage')%(CAMPAIGN_LEVELS.length-5):6;
  const run=startJourney(runSeed,CHALLENGE_GOLD,level,ROYAL_NAMES,{
    mode,heroId:daily?'warden':heroId,wildInventory:{shuffle:1,shield:1,polarity:1},
    shopBeforeFirstGate:true
  });
  return {...run,runId:mode+'-'+seed,dailyDate};
}
function nextWave(previous,discardId){
  if(discardId!=null&&(previous.relicIds.length!==6||!previous.relicIds.includes(discardId)))
    return previous;
  const relicIds=previous.relicIds.filter(id=>id!==discardId);
  const wave=previous.wave+1;
  const seed=journeySeed(previous.runSeed,wave,'endless');
  const level=6+(wave-1)%(CAMPAIGN_LEVELS.length-5);
  const run=startJourney(seed,journeyGoldBalance(previous),level,previous.equippedRoyals,{
    mode:'endless',heroId:previous.heroId,wave,shopBeforeFirstGate:true,
    wildInventory:journeyWildBalance(previous)
  });
  // Keep the previous wave's net score and remaining wallet, never its
  // transaction ledger. This bounds save size independently of run length.
  const draft={...run,runId:previous.runId,priorScore:journeyRunScore(previous),
    relicIds,purchasedRelicIds:relicIds,discardedRelic:discardId??null};
  return {...draft,offeredRelicIds:offerJourneyRelics(draft)};
}

export function isValidJourney(run){
  return !!run&&run.schemaVersion===JOURNEY_SCHEMA&&
    run.contentPackId===LAST_FLAME.id&&run.contentVersion===LAST_FLAME.version&&
    JOURNEY_PHASES.includes(run.phase)&&
    (run.mode===undefined||['daily','endless','campaign'].includes(run.mode))&&
    ((!isChallenge(run)&&run.wave===undefined)||(Number.isSafeInteger(run.wave)&&run.wave>0))&&
    (run.priorScore===undefined||Number.isSafeInteger(run.priorScore))&&
    (!run.balance71||(run.mode==='campaign'&&run.campaign&&
      [run.replayBudget,run.refunded].every(x=>x===undefined||Number.isSafeInteger(x)&&x>=0)&&
      (run.awards===undefined||Array.isArray(run.awards)&&run.awards.every(g=>[0,1,2].includes(g)))))&&
    (run.previousOffer===undefined||Array.isArray(run.previousOffer))&&
    (run.mode!=='daily'||/^\d{4}-\d{2}-\d{2}$/.test(run.dailyDate))&&
    (run.rerollCount===undefined||(Number.isInteger(run.rerollCount)&&
      run.rerollCount>=0&&run.rerollCount<=REROLL_RATES.length))&&
    (run.gateLosses===undefined||(Array.isArray(run.gateLosses)&&
      run.gateLosses.length===LAST_FLAME.encounters.length&&
      run.gateLosses.every(n=>Number.isSafeInteger(n)&&n>=0)))&&
    Number.isSafeInteger(run.runSeed)&&run.runSeed>=0&&
    Number.isSafeInteger(run.royalSeed)&&run.royalSeed>=0&&
    !!campaignLevel(run.levelNumber??1)&&
    Number.isInteger(run.encounterIndex)&&run.encounterIndex>=0&&
    run.encounterIndex<LAST_FLAME.encounters.length&&
    Array.isArray(run.relicIds)&&Array.isArray(run.offeredRelicIds)&&
    (run.purchasedRelicIds===undefined||Array.isArray(run.purchasedRelicIds))&&
    (run.shopForGate===undefined||run.shopForGate===null||
      Number.isInteger(run.shopForGate)&&run.shopForGate>=0&&
      run.shopForGate<LAST_FLAME.encounters.length)&&
    Array.isArray(run.completedEncounters)&&
    Number.isSafeInteger(run.goldSpent)&&run.goldSpent>=0&&
    Number.isSafeInteger(run.retryGoldSpent)&&run.retryGoldSpent>=0&&
    Number.isSafeInteger(run.goldStart)&&run.goldStart>=0&&
    Array.isArray(run.treasuryEvents)&&
    Array.isArray(run.wildEvents)&&run.wildEvents.every(e=>WILD_IDS.includes(e.wildId)&&
      (e.amount===1||e.amount===-1)&&typeof e.id==='string')&&
    WILD_IDS.every(id=>Number.isSafeInteger(run.wildInventoryStart?.[id])&&
      run.wildInventoryStart[id]>=0)&&
    Array.isArray(run.wildUsedIds)&&run.wildUsedIds.length<=(run.balance71?3:2)&&
    new Set(run.wildUsedIds).size===run.wildUsedIds.length&&
    run.wildUsedIds.every(id=>WILD_IDS.includes(id))&&
    typeof run.wildShieldArmed==='boolean'&&
    typeof run.wildRewardAvailable==='boolean'&&
    (run.wildRewardId===null||WILD_IDS.includes(run.wildRewardId))&&
    Array.isArray(run.equippedRoyals)&&run.equippedRoyals.length<=3&&
    new Set(run.equippedRoyals).size===run.equippedRoyals.length&&
    run.equippedRoyals.every(id=>ROYAL_NAMES.includes(id))&&
    Number.isInteger(run.retryCount)&&run.retryCount>=0&&run.retryCount<=RETRY_PRICE_RATES.length&&
    !!run.encounter&&
    (run.encounter.summonFee===undefined||
      (Number.isSafeInteger(run.encounter.summonFee)&&run.encounter.summonFee>=0&&
       run.encounter.summonFee<=SUMMON_FEES.reduce((sum,n)=>sum+n,0)))&&
    run.encounter.encounterId===LAST_FLAME.encounters[run.encounterIndex].id&&
    run.encounter.engineState?.version===14;
}
export function journeyRules(run){
  if(run.opening)return {...BASE_RELIC_RULES,...openingRules(run.encounterIndex,run.encounter)};
  const stage=campaignLevel(run.levelNumber||1);
  const rules={...BASE_RELIC_RULES,...(run.balance71?stageRules[run.levelNumber]:stage?.rules||{}),summonBeforeRefill:run.levelNumber>=6};
  const available=new Set(run.relicIds.filter(id=>!(run.encounter.relicUses[id]>0)));
  if(available.has('steady_hand'))rules.steerNoncrossPenalty=0;
  if(available.has('jackpot_spark'))rules.flipCrossJackpotGain=2;
  if(available.has('vault_seal'))rules.bankCapacityLoss=0;
  if(available.has('swing_coil'))rules.steerCrossSwingBonus=1;
  if(available.has('herald'))rules.maxConsecutiveSummons=2;
  rules.relicIds=run.relicIds;
  const level=comboLevel(run);
  if(level){
    rules.comboLevel=level;
    rules.gate=run.encounterIndex;
    rules.factor=goalFactor(level,run.encounterIndex);
  }
  if(run.balance71){
    rules.factor=1;
    rules.balance71=true;
    if(run.encounterIndex===2&&run.levelNumber===5)rules.breakFour=true;
  }else if(run.relicIds.includes('devils_bargain'))rules.snapLimit=(rules.snapLimit??10)-1;
  return encounterRules(run,rules);
}
export function journeyActions(run){
  if(run?.phase!=='playing')return [];
  const actions=overswingActions(run.encounter.engineState,journeyRules(run));
  if(run.balance71&&journeySummonPrice(run)>journeyGoldBalance(run))return actions.filter(a=>a.type!=='summon');
  return run.opening?openingActions(run,actions):actions;
}
// BANK earnings are provisional gate score. Only successful gates deposit
// into the one persistent spendable Gold balance.
export function journeyEarnedGold(run){
  if(run.balance71)return run.treasuryEvents.reduce((sum,e)=>sum+Math.max(0,e.amount),0);
  return run.completedEncounters.filter(e=>e.passed)
    .reduce((sum,e)=>sum+(e.coin??e.finalScore)-(e.summonFee||0),0);
}
export function journeyGoldBalance(run){
  return run.goldStart+run.treasuryEvents.reduce((sum,e)=>sum+e.amount,0);
}
// A single ledger entry per gate doubles as the use record. Retrying keeps
// the charge and the lock. Starting a new run or wave clears both.
export function burnUsed(run,gate=run?.encounterIndex){
  return !!run?.treasuryEvents?.some(e=>e.id===run.runId+'|burn:'+gate);
}
export function burnGoldSpent(run){
  return run.treasuryEvents.reduce((sum,e)=>e.id?.startsWith(run.runId+'|burn:')?sum-e.amount:sum,0);
}
function priorBurns(run){
  return LAST_FLAME.encounters.filter((_,i)=>i<run.encounterIndex&&burnUsed(run,i)).length;
}
export function burnPrice(run){
  return 50*(1+priorBurns(run));
}
export function burnOffer(run){
  if(run?.phase!=='playing'||run.opening||run.levelNumber<2||!isValidJourney(run)||burnUsed(run))return null;
  const {status,deal}=run.encounter.engineState;
  if(status!=='playing'||!deal||clockExpired(deal)||deal.pos>=deal.deck.length||
     !deal.hand.some(id=>id>=0&&id<40))return null;
  const price=burnPrice(run);
  return {price,used:priorBurns(run),affordable:journeyGoldBalance(run)>=price};
}
export function burnRefillCount(run,index){
  const d=run?.encounter?.engineState?.deal;
  if(!Number.isInteger(index)||!(d?.hand[index]<40)||!burnOffer(run))return 0;
  return handRefillCount(d,d.hand.filter((_,i)=>i!==index));
}
// Quote against the wallet before the tap. Unbanked points and pending fees
// never affect protection. Each accepted quote stays fixed until settlement.
export function journeySummonPrice(run){
  if(run?.balance71){
    const card=run.encounter.engineState.deal.royalQueue?.[0];
    return card==null?0:summonCost[royalRank(card)]||0;
  }
  if(run?.phase!=='playing'||journeyGoldBalance(run)<SUMMON_PROTECTION)return 0;
  const deal=run.encounter.engineState.deal;
  return deal.royalQueue?.length?summonFees(run)[deal.summonedRoyals?.length||0]??0:0;
}
export function journeyRunScore(run){
  return (run.priorScore||0)+journeyEarnedGold(run)-run.goldSpent;
}
export function journeyWildBalance(run){
  return wildBalance(run.wildInventoryStart,run.wildEvents);
}
export function journeyCanMirror(run){
  return run?.phase==='playing'&&!clockExpired(run.encounter.engineState.deal)&&run.relicIds.includes('mirror_shard')&&
    !run.encounter.relicUses.mirror_shard&&run.encounter.engineState.deal.hand.some(card=>card<40);
}
export const TACTIC_FEES=Object.freeze({shuffle:75,polarity:125,shield:150});

// A stored charge covers the item. An empty slot buys one at the same
// progressive price as the Market, and consumes it in the same transaction.
export function tacticOffer(run,id){
  if(!WILD_IDS.includes(id))return null;
  if(id==='shield'&&run.gift)return {stock:1,item:0,fee:0,price:0};
  const stock=journeyWildBalance(run)[id];
  const item=stock?0:marketWildPrice(run,id);
  return {stock,item,fee:TACTIC_FEES[id],price:item+TACTIC_FEES[id]};
}
export function canPreviewTactic(run,id){
  if(!isValidJourney(run)||run.phase!=='playing'||(!run.balance71&&run.wildUsedIds.length>=2)||run.wildUsedIds.includes(id)||
     !WILD_IDS.includes(id)||(!(run.gift&&id==='shield')&&!journeyWildBalance(run)[id]&&
       !(run.campaign&&run.mode==='campaign'&&unlockedWilds(run.levelNumber).includes(id))))return false;
  const d=run.encounter.engineState.deal;
  if(clockExpired(d))return false;
  if(id==='shuffle')return d.hand.some(card=>card<40)&&d.pos<d.deck.length;
  if(id==='polarity')return d.hand.some(card=>card<40||['J','K'].includes(royalRank(card)));
  return journeyActions(run).some(action=>action.type==='flip'||action.type==='steer');
}
export function journeyCanUseWild(run,id){
  return canPreviewTactic(run,id)&&journeyGoldBalance(run)>=tacticOffer(run,id).price;
}
function spendTactic(run,id){
  run=trackMission(run,null,true);
  if(id==='shield'&&run.gift)return {...run,gift:false,wildUsedIds:[...run.wildUsedIds,id]};
  const {price,item}=tacticOffer(run,id);
  const key=run.encounterIndex+':'+run.retryCount+':'+id;
  const events=run.wildEvents.slice();
  if(item)events.push({id:run.runId+'|wild:buy:'+key,wildId:id,amount:1,purchased:true});
  events.push({id:run.runId+'|wild:use:'+key,wildId:id,amount:-1});
  return {...run,wildEvents:events,wildUsedIds:[...run.wildUsedIds,id],
    ...(item?{wildPurchases:{...run.wildPurchases,[id]:paidWildCount(run,id)+1}}:{}),
    goldSpent:run.goldSpent+price,treasuryEvents:treasuryEvent(run,'tactic:'+key,-price)};
}
function gateBaseTarget(run){
  return priceBasis(run,run.encounterIndex);
}
export function journeyRetryPrice(run){
  if(run.retryCount>=RETRY_PRICE_RATES.length)return 0;
  if(run.balance71)return run.retryCount?250:0;
  const rate=RETRY_PRICE_RATES[run.retryCount];
  // Exclude encounter-specific boss SNAP penalties from the price.
  return Math.max(10,Math.round(gateBaseTarget(run)*rate/10)*10);
}
export function journeyCanRetry(run){
  return run?.phase==='retry_offer'&&run.retryCount<RETRY_PRICE_RATES.length&&
    journeyGoldBalance(run)>=journeyRetryPrice(run);
}
function treasuryEvent(run,id,amount,lifetimeDelta=0){
  return [...run.treasuryEvents,{id:run.runId+'|'+id,amount,lifetimeDelta}];
}
// A relic occupies one slot for the entire run. Only the introductory draft is free.
export function journeyRelicPrice(run,id){
  if(!run?.balance71||run.levelNumber===3)return 0;
  const price=relicCost[LAST_FLAME_RELICS[id]?.rarity]?.[run.relicIds.length];
  return run.rebate?Math.ceil(price/2):price;
}
export function journeyRerollPrice(run){
  if(run?.phase!=='choosing_relic'||run.trialRelic||run.wildRewardAvailable||
    !run.offeredRelicIds.length)return 0;
  const rate=REROLL_RATES[run.rerollCount||0];
  if(!rate||!draftPool(run).some(r=>!run.offeredRelicIds.includes(r.id)))return 0;
  const target=priceBasis(run,run.shopForGate??run.encounterIndex+1);
  return Math.max(10,Math.round(target*rate/10)*10);
}
export function stepJourney(run,command){
  if(!isValidJourney(run)||!command||typeof command!=='object')return run;
  if(command.type==='CONTINUE_ENDLESS'&&run.mode==='endless'&&run.phase==='won')
    return nextWave(run,command.discardId);
  if(run.opening && run.phase==='retry_offer' && command.type==='REPLAY_GATE'){
    return {...run,phase:'playing',completedEncounters:run.completedEncounters.slice(0,-1),
      encounter:openingDeal(run.encounter,run.encounterIndex,run.decisionOpening)};
  }
  if(command.type==='ABANDON'){
    if(run.phase==='won'||run.phase==='lost'||run.phase==='abandoned')return run;
    return {...run,phase:'abandoned',offeredRelicIds:[]};
  }
  if(run.wildRewardAvailable&&starterOptions(run.levelNumber,run.mastered).length&&run.phase==='choosing_relic'&&run.shopForGate===0){
    if(command.type!=='CHOOSE_WILD'||!starterOptions(run.levelNumber,run.mastered).includes(command.wildId))return run;
    return {...run,wildRewardAvailable:false,wildRewardId:command.wildId,
      wildEvents:[...run.wildEvents,{id:starterId(run.levelNumber,run.mastered),wildId:command.wildId,amount:1}]};
  }
  if(command.type==='TOGGLE_MISSION'&&run.phase==='choosing_relic'&&missionFor(run)){
    return {...run,mission:run.mission?null:{id:missionFor(run),snaps:0,crosses:0,banks:0,best:0,helped:false}};
  }
  if(run.phase==='retry_offer'){
    if(command.type==='ACCEPT_DEFEAT')return {...run,phase:'lost'};
    if(command.type!=='BUY_RETRY'||!journeyCanRetry(run))return run;
    const price=journeyRetryPrice(run),retryCount=run.retryCount+1;
    // Each consumed Tactic has its own transaction; refund the failed
    // attempt without undoing the real Gold cost of retrying.
    const prefix=run.runId+'|wild:use:'+run.encounterIndex+':'+run.retryCount+':';
    const spent=run.wildEvents.filter(e=>e.amount===-1&&e.id.startsWith(prefix));
    const refunds=spent.map(e=>({id:run.runId+'|wild:refund:'+
      run.encounterIndex+':'+run.retryCount+':'+e.wildId,wildId:e.wildId,amount:1}));
    const encounter=dealFor(run,run.encounterIndex);
    return {...run,phase:'playing',retryCount,
      wildEvents:[...run.wildEvents,...refunds],wildUsedIds:[],
      goldSpent:run.goldSpent+price,retryGoldSpent:run.retryGoldSpent+price,
      treasuryEvents:treasuryEvent(run,'retry:'+run.encounterIndex+':'+retryCount,-price),
      // Failed gate earnings are discarded, not counted toward Treasury or lifetime Gold.
      completedEncounters:run.completedEncounters.filter(e=>e.id!==run.encounter.encounterId),
      wildShieldArmed:false,
      // Same Royal order and Relic each attempt.
      encounter};
  }
  if(run.phase==='choosing_relic'&&run.trialRelic){
    if(command.type!=='EQUIP_TRIAL'||run.shopForGate!==0||
      relicLevels[run.trialRelic]!==run.levelNumber)return run;
    return {...run,trialRelic:null,relicIds:[run.trialRelic],
      purchasedRelicIds:[run.trialRelic],offeredRelicIds:[]};
  }
  if(command.type==='REROLL_RELICS'){
    const quote=journeyRerollPrice(run);
    const price=run.refresh?0:quote;
    if(!quote||journeyGoldBalance(run)<price)return run;
    run={...run,refresh:false};
    const rerollCount=(run.rerollCount||0)+1;
    const gate=run.shopForGate??run.encounterIndex+1;
    const draft={...run,rerollCount,
      previousOffer:[...run.offeredRelicIds,...(run.previousOffer||[])],
      treasuryEvents:treasuryEvent(run,'reroll:'+gate+':'+rerollCount,-price),
      goldSpent:run.goldSpent+price};
    return {...draft,offeredRelicIds:offerJourneyRelics(draft)};
  }
  if(run.phase==='choosing_relic'&&
     (command.type==='BUY_RELIC'||command.type==='SKIP_RELIC')){
    const nextIndex=run.shopForGate??run.encounterIndex+1;
    if(nextIndex>=LAST_FLAME.encounters.length)return run;
    const buying=command.type==='BUY_RELIC';
    if(buying&&(!run.offeredRelicIds.includes(command.relicId)||
       !draftPool(run).some(r=>r.id===command.relicId)))return run;
    if(buying&&run.balance71){
      const cost=journeyRelicPrice(run,command.relicId);
      if(!Number.isSafeInteger(cost)||cost>journeyGoldBalance(run))return run;
      run={...run,rebate:false,goldSpent:run.goldSpent+cost,
        treasuryEvents:treasuryEvent(run,(run.rebate?'discount:':'relic:')+nextIndex,-cost)};
    }
    const encounter=dealFor(run,nextIndex);
    return {...run,phase:'playing',encounterIndex:nextIndex,retryCount:0,
      wildUsedIds:[],wildShieldArmed:false,
      relicIds:buying?[...run.relicIds,command.relicId]:run.relicIds,
      rerollCount:0,previousOffer:[],
      purchasedRelicIds:buying?[...(run.purchasedRelicIds||run.relicIds),command.relicId]:
        (run.purchasedRelicIds||run.relicIds),
      shopForGate:null,offeredRelicIds:[],
      encounter:run.opening?openingDeal(encounter,nextIndex,run.decisionOpening):encounter};
  }
  if(run.phase!=='playing')return run;
  if(command.type==='FINISH_GATE'){
    if(!canFinishGate(run))return run;
    return settleGate(run);
  }
  if(command.type==='BURN'){
    const offer=burnOffer(run);
    if(!offer?.affordable)return run;
    const engineState=burnHandCard(run.encounter.engineState,command.index,command.card);
    if(engineState===run.encounter.engineState)return run;
    return {...trackMission(run,null,true),encounter:{...run.encounter,engineState},
      goldSpent:run.goldSpent+offer.price,
      treasuryEvents:treasuryEvent(run,'burn:'+run.encounterIndex,-offer.price)};
  }
  const mirror=command.type==='MIRROR'||(command.type==='USE_WILD'&&command.wildId==='mirror_shard');
  if(mirror&&(!journeyCanMirror(run)||!Number.isInteger(command.index)||
      !(run.encounter.engineState.deal.hand[command.index]<40)))return run;
  if(command.type==='USE_WILD'&&command.wildId!=='polarity'&&!mirror){
    const id=command.wildId;
    if(!journeyCanUseWild(run,id))return run;

    if(id==='shield')return {...spendTactic(run,id),
      wildShieldArmed:true};
    if(id==='shuffle'){
      const seed=journeySeed(run.runSeed,run.encounterIndex,
        'wild-shuffle:'+run.encounter.engineState.deal.pos+':'+run.encounter.engineState.deal.plays);
      const engine=shuffleWildHand(run.encounter.engineState,seed);
      if(engine===run.encounter.engineState)return run;
      return {...spendTactic(run,id),
        encounter:{...run.encounter,engineState:engine}};
    }
    return run;
  }
  const polarity=command.type==='USE_WILD'&&command.wildId==='polarity';
  if(polarity&&(!journeyCanUseWild(run,'polarity')||
      !Number.isInteger(command.index)||
      !(()=>{const card=run.encounter.engineState.deal.hand[command.index];return Number.isInteger(card)&&(card<40||['J','K'].includes(royalRank(card)));})()))return run;
  if(!polarity&&!mirror&&(command.type!=='PLAY'||!command.action))return run;
  const action=polarity||mirror?{type:'steer',index:command.index}:command.action;
  if(run.balance71&&action.type==='summon'&&journeySummonPrice(run)>journeyGoldBalance(run))return run;
  if(run.opening&&!journeyActions(run).some(a=>a.type===action.type&&(a.type!=='steer'||a.index===action.index)))return run;
  const old=run.encounter;
  const rules=journeyRules(run);
  const engine=stepOverswing(old.engineState,action,{
    ...rules,polarityReverse:polarity||mirror,mirrorShard:mirror,
    shieldNextSnap:run.wildShieldArmed});
  if(engine===old.engineState)return run;
  const pendingShield=run.wildShieldArmed&&!engine.lastAction?.shielded;
  const triggered=engine.lastAction?.modifiersApplied||[];
  const uses={...old.relicUses};
  for(const id of triggered)if(run.relicIds.includes(id))uses[id]=(uses[id]||0)+1;
  const snapCount=old.snapCount+(engine.lastAction?.snap?1:0);
  const content=LAST_FLAME.encounters[run.encounterIndex];
  const objective=content.objective;
  const penalty=!run.balance71&&!run.opening&&!canFinishGate(run)&&engine.lastAction?.snap&&
    objective?.type==='snap_target_tax'?bossPenalty(run.levelNumber):0;
  const target=old.effectiveTarget+Math.round(penalty*(rules.factor||1));
  // A missed deposit must have been legal at that instant. Exclude protected
  // snaps and any play after the gate was already secured.
  const missed=rules.comboLevel&&engine.lastAction?.snap&&!engine.lastAction.shielded&&
    !canFinishGate(run)&&overswingActions(old.engineState,rules).some(a=>a.type==='bank')
      ? overswingPayout(old.engineState,rules) : 0;
  const encounter={...old,engineState:engine,relicUses:uses,snapCount,
    ...(missed?{missed}:{}),
    effectiveTarget:target,...resolveEncounter(run,engine,target,rules)};
  run=trackMission(run,engine.lastAction);
  if(action.type==='summon'&&run.balance71){
    const fee=journeySummonPrice(run);
    run={...run,goldSpent:run.goldSpent+fee,treasuryEvents:treasuryEvent(run,
      'summon:'+run.encounterIndex+':'+run.retryCount+':'+engine.deal.summonedRoyals.length,-fee)};
  }else if(action.type==='summon')encounter.summonFee=(old.summonFee||0)+journeySummonPrice(run);
  const advanced={...(polarity?spendTactic(run,'polarity'):run),encounter,
    ...(rules.comboLevel&&action.type==='summon'?
      {knownRoyals:[...(run.knownRoyals||[]).slice(0,engine.deal.summonedRoyals.length-1),
        royalRank(engine.lastAction.card),...(run.knownRoyals||[]).slice(engine.deal.summonedRoyals.length)]}:{}),
    wildShieldArmed:pendingShield};
  return engine.status==='over'?settleGate(advanced):advanced;
}

// Once the banked score qualifies, a bonus swing cannot take the win away.
export function canFinishGate(run){
  return run?.phase==='playing'&&run.encounter.engineState.deal.T>=run.encounter.effectiveTarget;
}
export function gatePayout(run){
  const gate=run.encounterIndex;
  const replay=run.awards?.includes(gate);
  if(run.opening)return replay?0:[60,150,360][gate];
  const engine=run.encounter.engineState;
  if(!run.balance71)return engine.deal.coin??overswingFinal(engine);
  const base=gateGold(run.levelNumber,gate);
  // Replayed gates can reimburse this level's costs, never yield net profit.
  const available=Math.max(0,(run.replayBudget||0)+run.goldSpent-(run.refunded||0));
  return replay?Math.min(Math.round(base/4),available):base;
}

function settleGate(advanced){
  const run=advanced;
  const {engineState:engine,effectiveTarget,snapCount}=run.encounter;
  const content=LAST_FLAME.encounters[run.encounterIndex];
  const finalScore=overswingFinal(engine);
  const repeated=!!run.awards?.includes(run.encounterIndex);
  const coin=gatePayout(run);
  const result={id:content.id,finalScore,target:effectiveTarget,...(comboLevel(run)||run.balance71||run.opening?{coin,repeated}:{}),
    snaps:snapCount,passed:finalScore>=effectiveTarget};
  if(run.campaign&&run.levelNumber>1){
    const losses=[...(run.gateLosses||[0,0,0])];
    losses[run.encounterIndex]=result.passed?0:(losses[run.encounterIndex]||0)+1;
    advanced={...advanced,gateLosses:losses};
  }
  // Keep the gross score for qualification. Deposit a single net event so
  // reloads cannot re-charge a fee, even after a failed attempt or retry.
  const fee=result.passed?Math.min(coin,run.encounter.summonFee||0):0;
  if(fee)result.summonFee=fee;
  const completedEncounters=[...run.completedEncounters,result];
  if(!result.passed)return {...advanced,phase:'retry_offer',completedEncounters};
  let credited={...advanced,completedEncounters,
    treasuryEvents:treasuryEvent(run,'gate:'+run.encounterIndex,coin-fee,coin-fee)};
  if(run.balance71||run.opening){
    const task=missionReward(run);
    const taskGold=task==='clean'?400:task==='big'?500:0;
    const prize=!repeated&&run.encounterIndex===2&&run.levelNumber%5===0?bonus[run.levelNumber/5]:0;
    credited={...credited,awards:[...new Set([...(run.awards||[]),run.encounterIndex])],
      refunded:(run.refunded||0)+(repeated?coin:0),mission:null,
      ...(task?{missionClaimed:true,wonTask:task,gift:task==='reserve',
        refresh:run.refresh||task==='two',rebate:run.rebate||task==='cross'}:{}),
      ...(prize?{bossGold:prize}:{})};
    if(taskGold||prize)credited.treasuryEvents=treasuryEvent(credited,taskGold?'mission':'boss',taskGold+prize);
  }
  if(run.encounterIndex===LAST_FLAME.encounters.length-1){
    return {...credited,phase:'won'};
  }
  const draft={...credited,phase:'choosing_relic',rerollCount:0,previousOffer:[],
    shopForGate:run.encounterIndex+1};
  return {...draft,offeredRelicIds:offerJourneyRelics(draft)};
}
export const EMPTY_JOURNEY_PROGRESS=Object.freeze({
  schemaVersion:JOURNEY_SCHEMA,totalRuns:0,wins:0,bestRunScore:0,
  lifetimeGold:0,ownedHeroIds:['warden'],ownedRoyalIds:[],equippedRoyalIds:[],
  wildInventory:{shuffle:0,polarity:0,shield:0},wildPurchases:{},creditedWildEventIds:[],
  creditedTreasuryEventIds:[],seenRoyalIds:[],
  discoveredRelicIds:[],unlockedStartingStyles:[],clearedChapterIds:[],
  recordedRunIds:[]
});
export function validJourneyProgress(value){
  return !!value&&value.schemaVersion===JOURNEY_SCHEMA&&
    Number.isInteger(value.totalRuns)&&Array.isArray(value.recordedRunIds)&&
    Array.isArray(value.discoveredRelicIds)&&
    Number.isSafeInteger(value.lifetimeGold)&&value.lifetimeGold>=0&&
    Array.isArray(value.creditedTreasuryEventIds)&&
    Array.isArray(value.creditedWildEventIds)&&
    WILD_IDS.every(id=>Number.isSafeInteger(value.wildInventory?.[id])&&
      value.wildInventory[id]>=0)&&
    Array.isArray(value.ownedRoyalIds)&&Array.isArray(value.equippedRoyalIds);
}
// Upgrade both legacy save formats. Historical lifetimeGold is THE starting
// spendable Gold balance; old Treasury is dropped, never summed into it.
// Royals previously gained through milestones remain permanently owned.
export function restoreJourneyProgress(value,oldRun=null){
  if(validJourneyProgress(value))return value;
  if(!value||![1,2,3,4].includes(value.schemaVersion)||
     !Number.isInteger(value.totalRuns)||
     !Array.isArray(value.recordedRunIds)||!Array.isArray(value.discoveredRelicIds))
    return EMPTY_JOURNEY_PROGRESS;
  if(value.schemaVersion===3)return {...EMPTY_JOURNEY_PROGRESS,...value,
    schemaVersion:JOURNEY_SCHEMA,wildInventory:wildInventory(value.wildInventory),
    creditedWildEventIds:[]};
  if(value.schemaVersion===4){
    // V4 already has a settled Tactic ledger. Never clear its credited IDs:
    // doing so could debit charges twice or award the same reward again.
    const cleared=new Set(value.clearedChapterIds||[]);
    const unlocked=[
      ...(cleared.has('first_ember')||cleared.has('last_flame_v1')?['J']:[]),
      ...(cleared.has('flip_discipline')?['Q']:[]),
      ...(cleared.has('scarce_chances')?['K']:[])
    ];
    const owned=[...new Set([...(value.ownedRoyalIds||[]),...unlocked])];
    return {...EMPTY_JOURNEY_PROGRESS,...value,
      schemaVersion:JOURNEY_SCHEMA,wildInventory:wildInventory(value.wildInventory),
      creditedWildEventIds:value.creditedWildEventIds||[],
      ownedRoyalIds:owned,
      equippedRoyalIds:[...new Set([...(value.equippedRoyalIds||[]),...unlocked])].slice(0,3)};
  }
  const oldGold=Math.max(0,value.lifetimeGold||0);
  const owned=ROYAL_NAMES.filter((_,i)=>oldGold>=[40000,100000,180000][i]);
  // V2 credits successful gates but did not charge relics and retries against
  // lifetimeGold. Deduct expenditures from the current run exactly once.
  const outstanding=oldRun?.schemaVersion===2&&oldRun.runId&&!value.recordedRunIds.includes(oldRun.runId)
    ?Math.max(0,oldRun.goldSpent||0):0;
  const {treasuryGold,creditedBankIds,...old}=value;
  const oldSpendIds=outstanding&&Array.isArray(oldRun.treasuryEvents)
    ?oldRun.treasuryEvents.filter(e=>e.amount<0).map(e=>e.id):[];
  return {...EMPTY_JOURNEY_PROGRESS,...old,schemaVersion:JOURNEY_SCHEMA,
    lifetimeGold:Math.max(0,oldGold-outstanding),
    ownedRoyalIds:owned,equippedRoyalIds:owned.slice(0,2),
    creditedTreasuryEventIds:[...new Set([...(value.creditedTreasuryEventIds||[]),...oldSpendIds])]};
}
// Current-schema runs saved before the per-gate relic change had a cumulative
// relicIds list. Keep it as purchase history, but only retain the relic paid
// for in the *current* gate. No extra charge is applied on migration.
function restoreGateRelicState(run){
  if(Array.isArray(run.purchasedRelicIds))return run;
  const purchasedRelicIds=run.relicIds.slice();
  const activePhase=run.phase==='playing'||run.phase==='retry_offer';
  const boughtForCurrentGate=run.treasuryEvents.some(e=>
    typeof e.id==='string'&&e.id.endsWith('|relic:'+run.encounterIndex));
  const shopForGate=run.phase==='choosing_relic'?run.encounterIndex+1:null;
  const migrated={...run,purchasedRelicIds,
    relicIds:activePhase&&boughtForCurrentGate?purchasedRelicIds.slice(-1):[],
    shopForGate};
  if(shopForGate!==null)
    migrated.offeredRelicIds=offerJourneyRelics(migrated);
  return migrated;
}
export function restoreJourneyRun(value,progress=EMPTY_JOURNEY_PROGRESS){
  if(isValidJourney(value)){
    let saved=restoreGateRelicState(value);
    // Retire the former Deck preview without touching its settled charges.
    if('revealedCardIds' in saved||'revealPurchaseCount' in saved||'revealGoldSpent' in saved){
      const {revealedCardIds,revealPurchaseCount,revealGoldSpent,...current}=saved;
      saved=current;
    }
    if(saved.opening&&saved.phase==='playing'&&saved.encounterIndex===2&&saved.encounter.effectiveTarget===450)
      saved={...saved,encounter:{...saved.encounter,effectiveTarget:openingGoal(2)}};
    if(!saved.wildPurchases&&progress?.wildPurchases)
      saved={...saved,wildPurchases:{...progress.wildPurchases}};
    // V5 gate-only saves keep their existing inventory and settled purchases.
    // Generate offers under the new eligibility rules only on first upgrade.
    if(saved.mode===undefined){
      saved={...saved,mode:'campaign',heroId:'warden',wave:1,rerollCount:0,previousOffer:[]};
      if(saved.phase==='choosing_relic'&&saved.offeredRelicIds.length)
        saved.offeredRelicIds=offerJourneyRelics(saved);
    }
    // Settle a victory left on the former post-boss selection screen.
    if(saved.phase==='choosing_wild')return {...saved,phase:'won',wildRewardAvailable:false};
    if(saved.campaign===undefined&&saved.phase==='choosing_relic'){
      const updated={...saved,campaign:true,wildRewardAvailable:false};
      return {...updated,offeredRelicIds:offerJourneyRelics(updated)};
    }
    return saved;
  }
  if(!value||![1,2,3,4].includes(value.schemaVersion)||
     !Number.isSafeInteger(value.runSeed)||!campaignLevel(value.levelNumber??1)||
     !Array.isArray(value.completedEncounters)||!Array.isArray(value.relicIds)||
     !value.encounter)return null;
  const owned=(progress.ownedRoyalIds||[]).filter(id=>ROYAL_NAMES.includes(id));
  const legacyTier=value.royalTier||0;
  const selected=ROYAL_NAMES.slice(0,legacyTier).filter(id=>owned.includes(id)).slice(0,2);
  const oldEvents=value.schemaVersion===2&&Array.isArray(value.treasuryEvents)
    ?value.treasuryEvents:[];
  const seen=new Set(progress.creditedTreasuryEventIds||[]);
  const settledSum=oldEvents.filter(e=>seen.has(e.id))
    .reduce((sum,e)=>sum+e.amount,0);
  const goldStart=Math.max(0,progress.lifetimeGold-settledSum);
  const oldDeal=value.encounter?.engineState?.deal;
  // Preserve an active v13 fight, including all remaining physical Royal cards.
  // Future gates receive the new game-wide Royal seed.
  const restoredEngine=value.encounter?.engineState?.version===13&&oldDeal?
    {...value.encounter.engineState,version:14,deal:{...oldDeal,
      royalQueue:(oldDeal.pendingRoyals||[]).map(x=>x.card),
      summonedRoyals:oldDeal.hand.filter(id=>id>=40),
      consecutiveSummons:0,resonancePoints:0}}:value.encounter?.engineState;
  const migration={...value,schemaVersion:JOURNEY_SCHEMA,
    royalSeed:journeySeed(value.runSeed,0,'royals'),
    wildUsedIds:(value.wildEvents||[]).filter(e=>e.amount===-1&&
      e.id?.includes('|wild:use:'+value.encounterIndex))
      .map(e=>e.wildId).slice(0,2),
    encounter:{...value.encounter,engineState:restoredEngine},
    goldStart:value.schemaVersion>=3?value.goldStart:goldStart,
    equippedRoyals:value.schemaVersion>=3?value.equippedRoyals:selected,
    retryCount:value.retryCount||0,retryGoldSpent:value.retryGoldSpent||0,
    treasuryEvents:value.schemaVersion>=3?value.treasuryEvents:oldEvents,
    goldSpent:value.goldSpent||0,
    wildInventoryStart:wildInventory(value.wildInventoryStart||progress.wildInventory),
    wildEvents:value.wildEvents||[],wildShieldArmed:!!value.wildShieldArmed,
    wildRewardAvailable:value.schemaVersion>=4?!!value.wildRewardAvailable:false,
    wildRewardId:value.schemaVersion>=4?value.wildRewardId:null};
  delete migration.treasuryStart;
  return isValidJourney(migration)?restoreJourneyRun(migration,progress):null;
}
// PREPARE always starts a new fight. Settle the previous run exactly once
// before replacing it, including earned Gold and consumed Wild Cards.
export function resetJourneyAtLevel(progress,previousRun,levelNumber,runSeed,heroId='warden'){
  const previous=isValidJourney(previousRun)?previousRun:null;
  const stopped=previous&&!['won','lost','abandoned'].includes(previous.phase)
    ?stepJourney(previous,{type:'ABANDON'}):previous;
  const credited=stopped?recordJourneyGold(progress,stopped):restoreJourneyProgress(progress);
  const settled=stopped?recordJourneyProgress(credited,stopped):credited;
  const stage=campaignLevel(levelNumber);
  if(!stage||levelNumber>campaignNextLevel(settled.clearedChapterIds))return null;
  const firstClear=!settled.clearedChapterIds.includes(stage.id)&&
    !(levelNumber===1&&settled.clearedChapterIds.includes('last_flame_v1'));
  const royals=levelNumber<7?[]:(settled.equippedRoyalIds||[]).filter(id=>
    ROYAL_NAMES.includes(id)&&settled.ownedRoyalIds.includes(id));
  // The Scout is permanent. Queen and King can be tried at their debut level.
  const guest=levelNumber===14?'Q':levelNumber===23?'K':null;
  if(guest&&!settled.ownedRoyalIds.includes(guest))royals.push(guest);
  const mastered=settled.clearedChapterIds.includes(CAMPAIGN_LEVELS.at(-1).id);
  const trialRelic=levelNumber===3&&firstClear&&Object.keys(relicLevels).find(id=>relicLevels[id]===levelNumber&&
    !settled.discoveredRelicIds.includes(id));
  const fee=heroCost[heroId]||0;
  if(fee>settled.lifetimeGold||fee&&!settled.ownedHeroIds?.includes(heroId))heroId='warden';
  const cost=heroCost[heroId]||0;
  const run=startJourney(runSeed,settled.lifetimeGold,levelNumber,royals,{
    balance71:levelNumber>1,ledger:{...levelLedger(settled,levelNumber),
      refresh:(settled.rerolls||0)>0,rebate:(settled.discounts||0)>0},
    gateLosses:settled.lossesByLevel?.[levelNumber],
    campaign:true,scoringVersion:1,heroId,mastered,
    wildInventory:settled.wildInventory,wildPurchases:settled.wildPurchases,
    shopBeforeFirstGate:true
  });
  if(cost&&run.balance71){
    run.goldSpent=cost;
    run.treasuryEvents=treasuryEvent(run,'hero',-cost);
  }
  const offer=(firstClear||(mastered&&levelNumber>=17))&&starterOptions(levelNumber,mastered).length>0&&
    !settled.creditedWildEventIds.includes(starterId(levelNumber,mastered));
  const purchasedRoyals=royals.filter(id=>settled.purchasedRoyals?.includes(id));
  return {progress:settled,run:{...run,purchasedRoyals,trialRelic:trialRelic||null,wildRewardAvailable:offer}};
}
export function buyRoyal(progress,id){
  const old=restoreJourneyProgress(progress),price=ROYAL_PRICES[id];
  if(!ROYAL_NAMES.includes(id)||old.ownedRoyalIds.includes(id)||old.lifetimeGold<price)return old;
  const owned=[...old.ownedRoyalIds,id];
  return {...old,lifetimeGold:old.lifetimeGold-price,
    ...(price>0?{purchasedRoyals:[...(old.purchasedRoyals||[]),id]}:{}),
    ownedRoyalIds:owned,equippedRoyalIds:[...new Set([...old.equippedRoyalIds,id])].slice(0,3)};
}
// Inventory purchases and instant buys share the same base price.
export const MARKET_WILD_PRICES=Object.freeze({
  shuffle:75,polarity:100,shield:150
});
// Inventory also contains free rewards. Only successful Market purchases count.
function paidWildCount(progress,id){
  const n=progress.wildPurchases?.[id];
  return Number.isSafeInteger(n)&&n>0?n:0;
}
export function marketWildPrice(progress,id){
  if(!WILD_IDS.includes(id))return 0;
  const base=MARKET_WILD_PRICES[id];
  return base;
}
export function buyMarketWild(progress,id){
  const old=restoreJourneyProgress(progress),price=marketWildPrice(old,id);
  if(!WILD_IDS.includes(id)||!price||old.lifetimeGold<price)return old;
  return {...old,lifetimeGold:old.lifetimeGold-price,
    wildPurchases:{...old.wildPurchases,[id]:paidWildCount(old,id)+1},
    wildInventory:{...old.wildInventory,[id]:(old.wildInventory[id]||0)+1}};
}
export function toggleRoyalEquipped(progress,id){
  const old=restoreJourneyProgress(progress);
  if(!old.ownedRoyalIds.includes(id))return old;
  const equipped=old.equippedRoyalIds.includes(id)?
    old.equippedRoyalIds.filter(x=>x!==id):
    [...old.equippedRoyalIds,id].slice(0,3);
  return {...old,equippedRoyalIds:equipped};
}
export function recordJourneyGold(progress,run){
  if(!isValidJourney(run))return progress;
  const old=restoreJourneyProgress(progress);
  const seenGold=new Set(old.creditedTreasuryEventIds);
  const seenWild=new Set(old.creditedWildEventIds);
  const taught=run.relicIds.filter(id=>!old.discoveredRelicIds.includes(id));
  if(isChallenge(run))
    return taught.length?{...old,discoveredRelicIds:[...old.discoveredRelicIds,...taught]}:old;
  const pendingGold=run.treasuryEvents.filter(e=>!seenGold.has(e.id));
  const pendingWild=run.wildEvents.filter(e=>!seenWild.has(e.id));
  if(!pendingGold.length&&!pendingWild.length&&!taught.length)return old;
  const wildPurchases={...old.wildPurchases};
  for(const e of pendingWild)if(e.purchased)wildPurchases[e.wildId]=(wildPurchases[e.wildId]||0)+1;
  const ledger={};
  if((run.balance71||run.opening)&&pendingGold.length){
    const before=levelLedger(old,run.levelNumber);
    const replayBudget=Math.max(0,before.replayBudget+pendingGold.reduce((sum,e)=>{
      const gate=Number(e.id.split('|gate:')[1]);
      return sum+(e.amount<0?-e.amount:before.awards.includes(gate)?-e.amount:0);
    },0));
    // A voucher can outlive this shop (for example, when all slots were filled).
    if(run.balance71){
      const earned=pendingGold.some(e=>e.id.endsWith('|gate:1'))?run.wonTask:null;
      const refreshes=pendingGold.filter(e=>e.id.includes('|reroll:')&&e.amount===0).length;
      const discounts=pendingGold.filter(e=>e.id.includes('|discount:')).length;
      ledger.rerolls=Math.max(0,(old.rerolls||0)+Number(earned==='two')-refreshes);
      ledger.discounts=Math.max(0,(old.discounts||0)+Number(earned==='cross')-discounts);
    }
    ledger.levelEconomy={...old.levelEconomy,[run.levelNumber]:{replayBudget,
      awards:[...new Set([...before.awards,...(run.awards||[])])],
      missionClaimed:!!(before.missionClaimed||run.missionClaimed)}};
  }
  return {...old,...ledger,wildPurchases,
    discoveredRelicIds:[...old.discoveredRelicIds,...taught],
    lifetimeGold:Math.max(0,old.lifetimeGold+
      pendingGold.reduce((sum,e)=>sum+e.amount,0)),
    creditedTreasuryEventIds:[...old.creditedTreasuryEventIds,...pendingGold.map(e=>e.id)],
    wildInventory:wildBalance(old.wildInventory,pendingWild),
    creditedWildEventIds:[...old.creditedWildEventIds,...pendingWild.map(e=>e.id)]};
}
// Idempotent: a completed run may be observed repeatedly across React render or reload.
const royalReward=level=>ROYAL_NAMES.find(id=>ROYAL_REWARD_LEVEL[id]===level);
export function recordJourneyProgress(progress,run){
  if(!isValidJourney(run)||!['won','lost','abandoned'].includes(run.phase))return progress;
  const old=restoreJourneyProgress(progress);
  if(isChallenge(run))return recordChallenge(old,run);
  if(old.recordedRunIds.includes(run.runId))return old;
  const freeUnlock=run.phase==='won'&&(!run.balance71||run.levelNumber===6)?royalReward(run.levelNumber):null;
  const newlyOwned=freeUnlock&&!old.ownedRoyalIds.includes(freeUnlock)?
    [...old.ownedRoyalIds,freeUnlock]:old.ownedRoyalIds;
  const recovery=run.campaign&&run.levelNumber>1&&run.gateLosses?
    {lossesByLevel:{...old.lossesByLevel,[run.levelNumber]:run.gateLosses}}:{};
  return {...old,...recovery,totalRuns:old.totalRuns+1,wins:old.wins+(run.phase==='won'?1:0),
    ownedRoyalIds:newlyOwned,
    equippedRoyalIds:freeUnlock&&!old.ownedRoyalIds.includes(freeUnlock)?
      [...old.equippedRoyalIds,freeUnlock].slice(0,3):old.equippedRoyalIds,
    bestRunScore:Math.max(old.bestRunScore,journeyRunScore(run)),
    recordedRunIds:[...old.recordedRunIds,run.runId],
    discoveredRelicIds:[...new Set([...old.discoveredRelicIds,
      ...(run.purchasedRelicIds||run.relicIds)])],
    clearedChapterIds:run.phase==='won'?
      [...new Set([...old.clearedChapterIds,LAST_FLAME.id,
        campaignLevel(run.levelNumber||1).id])]:old.clearedChapterIds};
}

function recordChallenge(old,run){
  const score=journeyRunScore(run);
  if(run.mode==='daily'){
    const prior=old.dailyBest;
    if(prior?.date>run.dailyDate)return old;
    const same=prior?.date===run.dailyDate;
    const dailyBest={date:run.dailyDate,score:Math.max(same?prior.score:0,score),
      won:run.phase==='won'||(same&&prior.won)};
    if(same&&dailyBest.score===prior.score&&dailyBest.won===prior.won)return old;
    return {...old,dailyBest};
  }
  const gates=(run.wave-1)*3+run.completedEncounters.filter(e=>e.passed).length;
  const endlessBest=Math.max(old.endlessBest||0,score);
  const endlessGates=Math.max(old.endlessGates||0,gates);
  return old.endlessBest===endlessBest&&old.endlessGates===endlessGates?
    old:{...old,endlessBest,endlessGates};
}

function levelLedger(progress,level){
  const saved=progress.levelEconomy?.[level];
  const cleared=progress.clearedChapterIds?.includes(campaignLevel(level).id)||
    level===1&&progress.clearedChapterIds?.includes('last_flame_v1');
  return {awards:cleared?[0,1,2]:saved?.awards||[],missionClaimed:!!(cleared||saved?.missionClaimed),
    replayBudget:saved?.replayBudget||0};
}
export function startOpening(seed=Date.now(),progress=EMPTY_JOURNEY_PROGRESS,decisionOpening=false){
  const run=startJourney(seed,progress.lifetimeGold||0,1,[],{campaign:true});
  return {...run,...levelLedger(progress,1),opening:true,...(decisionOpening?{decisionOpening:true}:{}),encounter:openingDeal(run.encounter,0,decisionOpening)};
}

// Construct a fresh campaign fixture for simulations and level jumps.
export function levelPreview(search,seed=Date.now()){
  const params=new URLSearchParams(search);
  const raw=params.get('level');
  const stage=CAMPAIGN_LEVELS.find(item=>String(item.number)===raw);
  if(!stage&&params.get('opening')!=='1')return null;
  if(!stage||stage.number===1)return {progress:EMPTY_JOURNEY_PROGRESS,run:null};

  const cleared=CAMPAIGN_LEVELS.slice(0,stage.number-1);
  const royals=cleared.map(item=>royalReward(item.number)).filter(id=>id==='J');
  // Assume earlier clears earned their targets and introductory Wilds were saved.
  const scores=cleared.map(item=>item.number===1?570:
    2010+123*item.number+(item.number%5===0?bonus[item.number/5]:0));
  const gold=scores.reduce((a,b)=>a+b,0);
  const progress={...EMPTY_JOURNEY_PROGRESS,totalRuns:cleared.length,wins:cleared.length,bestRunScore:Math.max(...scores),
    recordedRunIds:cleared.map(item=>'preview-'+item.id),
    lifetimeGold:gold,ownedRoyalIds:royals,equippedRoyalIds:royals,seenRoyalIds:royals.filter(id=>id!==royalReward(stage.number-1)),
    discoveredRelicIds:Object.keys(relicLevels).filter(id=>relicLevels[id]<stage.number),
    wildInventory:wildInventory(Object.fromEntries(unlockedWilds(stage.number-1).map(id=>[id,1]))),
    creditedWildEventIds:cleared.filter(item=>starterOptions(item.number).length).map(item=>starterId(item.number)),
    clearedChapterIds:[LAST_FLAME.id,...cleared.map(item=>item.id)]};
  return resetJourneyAtLevel(progress,null,stage.number,seed);
}

// Browser previews start before the run so shopping changes the actual loadout.
// Only an explicit valid level replaces the save. The opening demo stays temporary.
export function debugSession(search){
  const preview=levelPreview(search);
  if(!preview)return null;
  const params=new URLSearchParams(search),level=preview.run?.levelNumber||1;
  const shop=level>=7&&params.get('market')==='1';
  const empty=level>=6&&params.get('royals')==='none';
  const custom=params.get('gold');
  const gold=/^\d{1,9}$/.test(custom??'')?Number(custom):preview.progress.lifetimeGold;
  return {temporary:params.get("level")!==String(level),view:shop?'market':level===1?'journey':'map',level,
    progress:{...preview.progress,lifetimeGold:gold,
      ...(empty?{ownedRoyalIds:[],equippedRoyalIds:[],seenRoyalIds:[]}:{}),
    }};
}

export function exitJourney(progress,run){
  // Claim a secured gate even if the player chose to play for extra Gold.
  const earned=canFinishGate(run)?stepJourney(run,{type:'FINISH_GATE'}):run;
  const stopped=stepJourney(earned,{type:'ABANDON'});
  const settled=recordJourneyProgress(recordJourneyGold(progress,stopped),stopped);
  return chronicle(settled,stopped,journeyRunScore(stopped));
}
