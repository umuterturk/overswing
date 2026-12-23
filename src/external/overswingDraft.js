import {builds} from '../premium/codex.js';
import {linkedRelic} from './relicLinks.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from './overswingJourneyContent.js';

// Weights per offer slot. When one tier has no legal candidates we renormalize
// the others. Stricter exclusions (unavailable Royal, duplicate, cap) never relax.
const rarityWeights=[
  {common:80,rare:20,epic:0},
  {common:55,rare:40,epic:5},
  {common:30,rare:50,epic:20}
];

export function draftPool(run){
  const endless=run.mode==='endless';
  const gate=run.shopForGate??run.encounterIndex+1;
  const weights=rarityWeights[gate];
  if(!weights||run.opening||run.relicIds.length>=(endless?6:run.balance71&&run.levelNumber<6?1:run.balance71&&run.levelNumber<13?2:3))return [];
  const epics=run.relicIds.filter(id=>LAST_FLAME_RELICS[id]?.rarity==='epic').length;
  return LAST_FLAME.relics.filter(r=>{
    if(run.relicIds.includes(r.id)||r.id===run.discardedRelic||!weights[r.rarity])return false;
    if(run.campaign&&r.level>run.levelNumber)return false;
    if(r.rarity==='epic'&&epics>=(endless?2:1))return false;
    if(r.requiresRoyal&&!run.equippedRoyals.includes(r.requiresRoyal))return false;
    if(r.id==='herald'&&run.equippedRoyals.length<2)return false;
    if(r.id==='royal_bloodline'&&!run.equippedRoyals.length)return false;
    return true;
  });
}

function weightedPick(candidates,weights,random){
  const tiers=Object.keys(weights).filter(t=>candidates.some(r=>r.rarity===t));
  let roll=random()*tiers.reduce((sum,t)=>sum+weights[t],0);
  const rarity=tiers.find(t=>(roll-=weights[t])<0)??tiers.at(-1);
  const choices=candidates.filter(r=>r.rarity===rarity);
  return choices[Math.floor(random()*choices.length)];
}

export function draftOffers(run,random){
  const pool=draftPool(run);
  const gate=run.shopForGate??run.encounterIndex+1;
  const weights=rarityWeights[gate];
  const matches=r=>run.relicIds.length>0&&!!linkedRelic(r.id,run.relicIds);
  // Completing a known trio stays possible even in a large pool. At the
  // boss, occasionally devote one slot to a missing third piece. All normal
  // exclusions and currency-independent deck generation still apply.
  const finishers=new Set();
  if(gate===2&&run.relicIds.length>=2){
    for(const {ids} of builds){
      const missing=ids.filter(id=>!run.relicIds.includes(id));
      if(missing.length===1)finishers.add(missing[0]);
    }
  }
  const drafted=[];
  // Prefer fresh choices on a reroll. Early levels with too few eligible
  // relics fill the remaining slots with the previous offer's alternatives.
  while(drafted.length<LAST_FLAME.rewards.offerCount&&pool.length){
    const fresh=pool.filter(r=>!run.previousOffer?.includes(r.id));
    const alternatives=fresh.length?fresh:pool.filter(r=>
      !run.previousOffer?.slice(0,LAST_FLAME.rewards.offerCount).includes(r.id));
    const legal=alternatives.length?alternatives:pool;
    const peers=run.balance71?legal.filter(r=>r.rarity===drafted[0]?.rarity):[];
    const candidates=peers.length?peers:legal;
    const wantMatch=!drafted.some(matches);
    const preferred=candidates.filter(r=>matches(r)===wantMatch);
    const finish=drafted.length?[]:candidates.filter(r=>finishers.has(r.id));
    let chosen;
    if(finish.length){
      const piece=weightedPick(finish,weights,random);
      if(random()<(piece.rarity==='epic' ? .25 : .45))chosen=piece;
    }
    chosen??=weightedPick(preferred.length?preferred:candidates,weights,random);
    drafted.push(chosen);
    pool.splice(pool.indexOf(chosen),1);
  }
  return drafted.map(r=>r.id);
}
