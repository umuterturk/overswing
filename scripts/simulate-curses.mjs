import assert from 'node:assert/strict';
import {seeded,signed,overswingPayout,overswingMultiplier} from '../src/external/engines.js';
import {royalRank,ROYAL_PRICES,ROYAL_MARKET_LEVEL} from '../src/external/overswingRoyals.js';
import {LAST_FLAME_RELICS as relic} from '../src/external/overswingJourneyContent.js';
import * as J from '../src/external/overswingJourney.js';
import {linkedRelic} from '../src/external/relicLinks.js';
import {strategyCommand} from './strategies.mjs';
import {CURSES,curseView,forecast} from '../src/external/overswingCurses.js';
import {readFileSync} from 'node:fs';
const sweep=process.argv[5]==='sweep';
const live=process.argv[5]==='live';
const plan=!sweep&&!live&&process.argv[5]?JSON.parse(readFileSync(process.argv[5])):{};
const [style,N,start]=process.argv.slice(2);
// Keep ordinary playing styles unchanged for matched comparisons. An optional
// second pass tests responding to the public Royal order and visible set links.
const informed=process.argv[6]==='informed';
const legacy=process.argv[6]==='legacy';
assert(process.argv[6]===undefined||informed||legacy);
assert(Number.isSafeInteger(+N)&&+N>0&&Number.isSafeInteger(+start)&&+start>0);
if(!sweep)for(const config of Object.values(plan))assert(CURSES.includes(config.id));
const [base,focus,reserve,early,refresh,retry,stock,hero]={
 Saver:['adaptive','duelist',5000,false,false,0,0,'warden'],
 Adaptive:['adaptive','duelist',1500,true,true,2,1,'warden'],
 Patient:['cautious','treasurer',2500,false,false,1,1,'warden'],
 Flipper:['flip','berserker',500,true,false,3,1,'reaper'],
 Royalist:['swing','royalist',0,true,true,3,2,'oracle'],

}[style];
function choose(r,rng){
 const gold=J.journeyGoldBalance(r),l=r.levelNumber;
 if(r.phase==='retry_offer')return {type:r.opening?'REPLAY_GATE':
 r.retryCount<retry&&J.journeyCanRetry(r)&&gold>=reserve+J.journeyRetryPrice(r)?'BUY_RETRY':'ACCEPT_DEFEAT'};
 if(J.canFinishGate(r))return {type:'FINISH_GATE'};
 if(r.phase==='choosing_relic'&&!r.trialRelic&&!r.wildRewardAvailable){
 const ids=r.offeredRelicIds.filter(id=>J.journeyRelicPrice(r,id)<=gold);if(!ids.length)return {type:'SKIP_RELIC'};
 const match=id=>relic[id].archetype===focus;
 if(informed&&l>=6){
   const finish=ids.find(id=>linkedRelic(id,r.relicIds)?.complete);
   if(finish)return {type:'BUY_RELIC',relicId:finish};
 }
 const price=J.journeyRerollPrice(r);
 if(refresh&&price&&!r.rerollCount&&!ids.some(match)&&gold>=reserve+price)return {type:'REROLL_RELICS'};
 const score=id=>4*match(id)+({common:0,rare:1,epic:2}[relic[id].rarity])+r.relicIds.filter(x=>relic[x].archetype===relic[id].archetype).length;
 return {type:'BUY_RELIC',relicId:[...ids].sort((a,b)=>score(b)-score(a))[0]};
 }
 let hold=false;
 if(informed&&r.phase==='playing'){
   const state=r.encounter.engineState,d=state.deal;
   if(r.knownRoyals?.[d.summonedRoyals.length]==='K'&&J.journeyActions(r).some(a=>a.type==='summon')){
     const rules=J.journeyRules(r),bounds=curseView(d,rules),amount=overswingPayout(state,rules);
     const canCross=d.hand.some(x=>x<40&&forecast(bounds,d.S,signed(x)).crossed);
     hold=!d.pot.length||d.plays<2||(d.relicState?.crosses>0&&canCross&&amount<500)||
       amount<({Saver:210,Adaptive:210,Patient:65,Flipper:110,Royalist:200}[style]);
   }
 }
 const c=strategyCommand(r,base,rng,true,hold);
 if(r.phase!=='playing')return c;
 const s=r.encounter.engineState,d=s.deal,rules=J.journeyRules(r),view=curseView(d,rules);
 if(c.action?.type==='flip'||c.wildId==='polarity'){
 if(J.journeyCanMirror(r)){

 const index=d.hand.findIndex(x=>x<40&&forecast(view,d.S,-signed(x)).crossed);
 if(index>=0)return {type:'MIRROR',index};
 }
 }
 // Preserve the Royalist's 2,000 gold reserve. A dangerous last hand card
 // can be burned before a blind flip, without looking at any future draws.
 if(style==='Royalist'&&d.hand.length===1&&d.pot.length&&d.scoutNext==null&&
    (c.action?.type==='flip'||c.action?.type==='steer')){
   const offer=J.burnOffer(r);
   if(offer&&gold>=offer.price+2000){
     const card=d.hand[0],path=forecast(view,d.S,signed(card));
     if(path.snap?!r.wildShieldArmed:overswingMultiplier(d)>1&&(path.S===0||path.resetsFour))
       return {type:'BURN',index:0,card};
   }
 }
 return c;
}
for(let i=+start;i<+start+ +N;i++){
 let p=J.EMPTY_JOURNEY_PROGRESS;
 for(let l=1;l<=30;l++){
 const m={style,i,l,opening:p.lifetimeGold,won:0,starts:0,f1:0,f2:0,f3:0,firstFail:0,gross:0,royals:0,tactics:0,fees:0,retries:0,refresh:0,burnGold:0,burns:0,actions:0,paid:0,unable:0,flip:0,steer:0,bank:0,summon:0,J:0,Q:0,K:0,crown:0,shield:0,shuffle:0,polarity:0,mirror:0,snaps:0,recovery:0,low:0};
 m.peak=0;m.goals=[];m.hits={};m.bossAttempts=0;let forked=false; m.min=Infinity;const picks={},triggers={};
 for(let a=0;a<10&&!m.won;a++){
 m.starts++;
 if(early)for(const id of ['Q','K'])if(l>=ROYAL_MARKET_LEVEL[id]&&!p.ownedRoyalIds.includes(id)&&p.lifetimeGold>=ROYAL_PRICES[id]+reserve){
 p=J.buyRoyal(p,id);m.royals+=ROYAL_PRICES[id];}
 for(const id of J.unlockedWilds(l))if(l>[7,10,11][['shield','shuffle','polarity'].indexOf(id)]&&p.wildInventory[id]<stock){
 const price=J.marketWildPrice(p,id);
 if(p.lifetimeGold>=reserve+price&&price<= (style==='Patient'?1600:style==='Flipper'?2400:style==='Royalist'?Infinity:2100)){
 p=J.buyMarketWild(p,id);m.tactics+=price;}
 }
 const seed=10000000+i*1000+l*20+a;
 const h=l>=(hero==='oracle'?5:8)?hero:'warden';
 let r=l===1?J.startOpening(seed):J.resetJourneyAtLevel(p,null,l,seed,h).run;
 if(legacy&&l>=6){
   assert.equal(r.phase,'choosing_relic');
   delete r.scoringVersion;
   r.encounter.effectiveTarget=J.journeyGateGoal(r,0);
 }
 const policySeed=J.journeySeed(seed,0,'behaviour');
 if(l>=16&&!live)r={...r,bossConfig:plan[l]??null};
 const random=seeded(policySeed);
 let calls=0;
 const rng=()=>{ calls++;return random(); };
 for(let step=0;!['won','lost'].includes(r.phase);step++){
 assert(step<1500,JSON.stringify(m));
 const c=choose(r,rng),n=J.stepJourney(r,c);
 if(sweep && !forked && l>=16 && r.phase==='choosing_relic' && n.phase==='playing' && n.encounterIndex===2){
   forked=true;
   const results=[];
   for(const id of ['base',...CURSES]){
     let copy=id==='base'?n:J.stepJourney({...r,bossConfig:{id}},c);
     assert.equal(copy.encounter.engineState.deal.curse?.id??'base',id);
     const replay=seeded(policySeed);
     for(let skip=0;skip<calls;skip++)replay();
     let plays=0;
     while(copy.phase==='playing'){
       const after=J.stepJourney(copy,choose(copy,replay));
       assert(after!==copy && ++plays<200);
       copy=after;
     }
     const result=copy.completedEncounters.at(-1);
     results.push([+result.passed,plays,result.finalScore,result.snaps]);
   }
   console.log(JSON.stringify({style,i,l,results}));
 }
 m.min=Math.min(m.min,J.journeyGoldBalance(r),J.journeyGoldBalance(n));
 assert(n!==r,JSON.stringify({style,i,l,c,phase:r.phase}));
 if(c.type==='BUY_RETRY')m.paid++;
 if(c.type==='USE_WILD')m[c.wildId]++;
 if(c.type==='MIRROR')m.mirror++;
 if(c.type==='BURN')m.burns++;
 if(['PLAY','MIRROR','USE_WILD','BURN'].includes(c.type))m.actions++;
 if(r.phase==='playing'){
 const gate=r.encounterIndex;
 m.goals[gate]??=r.encounter.effectiveTarget;
 if(c.action?.type==='bank'){
 const event=n.encounter.engineState.lastAction;
 assert.equal(event.points,overswingPayout(r.encounter.engineState,J.journeyRules(r)));
 if(gate===2&&!m.bossAttempts)m.peak=Math.max(m.peak,event.points);
 for(const hit of event.hits||[])m.hits[hit]=(m.hits[hit]||0)+1;
 }
 }
 if(c.action){
 const t=c.action.type;m[t]=(m[t]||0)+1;
 const d=r.encounter.engineState.deal;
 if(t==='steer'&&royalRank(d.hand[c.action.index]))m[royalRank(d.hand[c.action.index])]++;
 if(t==='bank'&&d.crownBonus)m.crown++;
 }
 if(n.completedEncounters.length>r.completedEncounters.length){
 const e=n.completedEncounters.at(-1);
 if(n.encounter.recoveryTier)m.recovery++;
 if(r.encounterIndex===2)m.bossAttempts++;
 m.snaps+=e.snaps;
 if(e.passed){m.gross+=e.coin??e.finalScore;m.fees+=e.summonFee||0;}
 else{m['f'+(r.encounterIndex+1)]++;m.firstFail||=r.encounterIndex+1;
 if(J.journeyRetryPrice(n)>J.journeyGoldBalance(n))m.unable++;}
 for(const [id,v] of Object.entries(n.encounter.relicUses))triggers[id]=(triggers[id]||0)+v;
 }
 r=n;
 }
 for(const id of r.relicIds)picks[id]=(picks[id]||0)+1;
 const burnGold=J.burnGoldSpent(r);
 m.gross+=r.bossGold||0;
 m.retries+=r.retryGoldSpent;m.refresh+=r.goldSpent-r.retryGoldSpent-burnGold;m.burnGold+=burnGold;
 p=J.recordJourneyProgress(J.recordJourneyGold(p,r),r);
 assert.equal(p.lifetimeGold,J.journeyGoldBalance(r));assert.deepEqual(p.wildInventory,J.journeyWildBalance(r));
 m.won=+(r.phase==='won');
 }
 m.end=p.lifetimeGold;m.low=+(m.end<2000);
 assert.equal(m.end,m.opening+m.gross-m.royals-m.tactics-m.fees-m.retries-m.refresh-m.burnGold);
 if(!sweep)console.log(JSON.stringify({...m,picks,triggers}));
 if(!m.won)break;
 }
}
