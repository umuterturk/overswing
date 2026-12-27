import {overswingPayout} from './engines.js';

// Hero choices apply to all three gates. Boss rules only apply at the third.
// Goal changes alter qualification, never the player's existing gold balance.
export const HEROES=Object.freeze([
  {id:'warden',name:'Warden',unlockLevel:2,limit:1,amount:60,
    description:'Once per gate, a BANK worth 200+ that would shrink your hand keeps its size.',
    matches:(a,rules)=>a.type==='bank'&&rules.wardenGuard},
  {id:'oracle',name:'Oracle',unlockLevel:11,limit:2,amount:35,
    description:'Each gate, your first 2 FLIP crossings reveal the next card.',
    matches:a=>a.type==='flip'&&a.swung},
  {id:'reaper',name:'Reaper',unlockLevel:21,limit:2,amount:25,
    description:'Each gate, your first 2 STEER crossings from 6 or farther on either side each add 3 to the pot.',
    matches:a=>a.type==='steer'&&a.swung&&Math.abs(a.from)>=6}
].map(Object.freeze));
export const heroFor=id=>HEROES.find(h=>h.id===id)||HEROES[0];

const active=run=>!run.opening&&(run.campaign||run.mode==='daily'||run.mode==='endless');

// Decide before resolving BANK so the card discard preview and the actual
// discard agree. A Vault Seal or a Pocket saves the Warden for a later BANK.
export function encounterRules(run,rules){
  if(!active(run)||heroFor(run.heroId).id!=='warden'||run.encounter.challenge?.heroCount||
      rules.bankCapacityLoss===0)return rules;
  const {engineState,effectiveTarget}=run.encounter;
  const d=engineState.deal;
  if(d.T>=effectiveTarget||!d.pot.length||d.handCap<=2||
     (d.bankCount===1&&run.relicIds.includes('smugglers_pocket'))||
     overswingPayout(engineState,rules)<200*(rules.factor||1))return rules;
  return {...rules,bankCapacityLoss:0,wardenGuard:true};
}

const safe=a=>a.snap===false;
const deep=a=>a.swung&&Math.abs(a.from)>=6;
const isBank=a=>a.type==='bank';
const discard=a=>safe(a)&&a.destination==='discard';

// Keep each binding adjacent to its trigger, signed amount and per-gate cap.
// The high-pressure fights offer a way to break the curse by playing differently.
const bindings=[
  null,null, // Level 1 is the scripted lesson
  ['Cold Spark',goal=>`First crossing cuts the goal by ${goal(-45)}.`,1,a=>a.swung&&-45],
  ['Horns',goal=>`First 2 crossings from 5 or farther on either side cut the goal by ${goal(-40)} each.`,2,
    a=>a.swung&&Math.abs(a.from)>=5&&-40],
  ['Kindling',goal=>`First 3 safe FLIPs in a row cut the goal by ${goal(-90)}.`,1,
    (a,b,s)=>s.flips===3&&-90],
  ['Copper Toll',goal=>`First BANK raises the goal by ${goal(50)} below 200, or cuts it by ${goal(-50)} at 200+.`,1,
    a=>isBank(a)&&((a.plain??a.points)<200?50:-50)],
  ['Bone Pile',goal=>`First 3 discarded STEERs without a SNAP raise the goal by ${goal(25)} each.`,3,a=>discard(a)&&25],
  ['Loose Link',goal=>`First Zero Break cuts the goal by ${goal(-120)}.`,1,a=>a.zeroBreak&&-120],
  ['Red Bet',goal=>`First 3 safe FLIPs landing right of zero each raise the goal by ${goal(35)}.`,3,
    a=>a.type==='flip'&&safe(a)&&a.to>0&&35],
  ['Hoard',goal=>`Your second BANK cuts the goal by ${goal(-120)}.`,1,(a,b)=>isBank(a)&&b.bankCount===1&&-120],
  ['Hot Iron',goal=>`First 3 safe landings at 8 or farther on either side raise the goal by ${goal(40)} each.`,3,
    a=>safe(a)&&Math.abs(a.to)>=8&&40],
  ['The Blade',goal=>`Cross twice in a row to cut the goal by ${goal(-60)}. Twice per gate.`,2,
    (a,b,s)=>s.crosses>0&&s.crosses%2===0&&-60],
  ['Ash Crown',goal=>`First 3 BANKs from left of zero raise the goal by ${goal(50)} each.`,3,
    (a,b)=>isBank(a)&&b.S<0&&50],

  ['Dive',goal=>`First 3 crossings to the left cut the goal by ${goal(-45)} each.`,3,a=>a.swung&&a.to<0&&-45],
  ['Undertow',goal=>`Every third FLIP raises the goal by ${goal(35)}, up to 5 times.`,5,
    (a,b)=>a.type==='flip'&&(b.flips+1)%3===0&&35],
  ['Death Knell',goal=>`Land on zero twice to cut the goal by ${goal(-180)}.`,1,
    (a,b,s)=>a.zeroBreak&&s.zeros===2&&-180],
  ['Harmony',goal=>`First 2 Resonance matches each cut the goal by ${goal(-80)}.`,2,a=>a.resonanceGained>0&&-80],
  ['Blue Veil',goal=>`First 3 safe landings at 1 on either side raise the goal by ${goal(45)} each.`,3,
    a=>safe(a)&&Math.abs(a.to)===1&&45],
  ['Riptide',goal=>`First 3 crossings from 6 or farther on either side cut the goal by ${goal(-55)} each.`,3,a=>deep(a)&&-55],

  ['Blood Trail',goal=>`First 3 back-to-back FLIPs raise the goal by ${goal(40)} each.`,3,
    (a,b,s)=>a.type==='flip'&&s.previous==='flip'&&40],
  ['Bridge Toll',goal=>`First 3 BANKs with fewer than 4 pot cards raise the goal by ${goal(55)} each.`,3,
    (a,b)=>isBank(a)&&b.pot.length<4&&55],
  ['Slipknot',goal=>`First 3 STEERs out of zero cut the goal by ${goal(-45)} each if safe.`,3,
    (a,b)=>a.type==='steer'&&safe(a)&&b.S===0&&-45],
  ['Stone Skin',goal=>`First BANK cuts the goal by ${goal(-160)} at 400+ or raises it by ${goal(60)} below.`,1,
    a=>isBank(a)&&((a.plain??a.points)>=400?-160:60)],
  ['Hammerfall',goal=>`First 3 STEER crossings right after a FLIP cut the goal by ${goal(-55)} each.`,3,
    (a,b,s)=>a.type==='steer'&&a.swung&&s.previous==='flip'&&-55],
  ['Three Locks',goal=>`First 3 deposits of rank 7+ without crossing each add ${goal(60)} to the goal.`,3,
    a=>safe(a)&&a.addedToPot>=7&&(a.swung?0:60)],

  ['Tribute',goal=>`First safe Royal STEER cuts the goal by ${goal(-140)}.`,1,
    a=>safe(a)&&a.type==='steer'&&a.card>=40&&-140],
  ['Slow Burn',goal=>`First 3 BANKs with at least 5 pot cards cut the goal by ${goal(-65)} each.`,3,
    (a,b)=>isBank(a)&&b.pot.length>=5&&-65],
  ['Mirror',goal=>`First 2 crossings landing as far from zero as they started cut the goal by ${goal(-95)} each.`,2,
    a=>a.swung&&a.from===-a.to&&-95],
  ['Carrion',goal=>`Every third discarded STEER without a SNAP adds ${goal(80)} to the goal. Twice per gate.`,2,
    (a,b,s)=>discard(a)&&s.discards%3===0&&80],
  ['Red Throne',goal=>`First 3 nonzero BANKs change the goal by −${goal(-60)} on the right or +${goal(60)} on the left.`,3,
    (a,b)=>isBank(a)&&b.S!==0&&-60*Math.sign(b.S)],
  ['Final Toll',goal=>`First 4 crossings change the goal by −${goal(-75)} each. Repeat the same crossing type for +${goal(50)} instead.`,4,
    (a,b,s)=>a.swung&&(s.lastCross===a.type?50:-75)]
];

const bosses=bindings.map((entry,level)=>{
  if(!entry)return null;
  const [name,describe,limit,trigger]=entry;
  return Object.freeze({id:'boss-'+level,name,description:describe(Math.abs),describe,limit,trigger});
});
export const bossFor=level=>bosses[level]??null;

// Signed deltas round the same way as resolution. Thresholds that check
// ordinary Gold (Copper Toll / Stone Skin) retain their original values.
export function encounterDescription(entry,factor=1){
  if(factor===1)return entry.description;
  const goal=delta=>Math.abs(Math.round(delta*factor));
  if(entry.describe)return entry.describe(goal);
  return entry.description.replace('200+ that',Math.ceil(200*factor)+'+ that')
    .replace('goal by '+entry.amount,'goal by '+goal(-entry.amount));
}

function streaks(old,a){
  return {
    flips:a.type==='flip'&&safe(a)?(old.flips||0)+1:0,
    crosses:a.swung?(old.crosses||0)+1:0,
    zeros:(old.zeros||0)+(a.zeroBreak?1:0),
    discards:(old.discards||0)+(discard(a)?1:0),
    previous:old.previous,lastCross:old.lastCross
  };
}

// Resolve against the actual action, after the engine and base SNAP penalty.
// Counters live on the encounter so gate changes and retries reset them, but
// reloading an in-progress gate does not let players duplicate one-off buffs.
export function resolveEncounter(run,engine,effectiveTarget,rules={}){
  if(!active(run))return {effectiveTarget};
  const before=run.encounter.engineState.deal,old=run.encounter.challenge||{};
  const a=engine.lastAction;
  if(!a||before.T>=run.encounter.effectiveTarget)
    return {effectiveTarget,challenge:{...old,feedback:''}};
  const hero=heroFor(run.heroId);
  const boss=!run.balance71&&run.encounterIndex===2?bossFor(run.levelNumber):null;
  const s=streaks(old,a);
  let heroCount=old.heroCount||0,bossCount=old.bossCount||0;
  const fired=heroCount<hero.limit&&hero.matches(a,rules);
  let delta=0;
  if(fired){
    heroCount++;
    if(!run.balance71)delta-=hero.amount;
    if(hero.id==='reaper'){
      engine={...engine,deal:{...engine.deal,relicPoints:(engine.deal.relicPoints||0)+3},
        lastAction:{...a,relicGain:(a.relicGain||0)+3}};
    }else if(hero.id==='oracle'){
      const d=engine.deal;
      if(d.pos<d.deck.length)
        engine={...engine,deal:{...d,scoutNext:d.deck[d.pos]}};
    }
  }
  const price=boss&&bossCount<boss.limit?boss.trigger(a,before,s):0;
  if(price){
    bossCount++;
    delta+=price;
  }
  delta=Math.round(delta*(rules.factor||1));
  const source=[fired&&hero.name,price&&boss.name].filter(Boolean).join(' + ');
  const benefit=fired&&!price&&({warden:'Slot saved',oracle:engine.deal.scoutNext!=null?'Next card':'',reaper:'Pot +3'})[hero.id];
  const feedback=source?[source,benefit,!!delta&&'Target '+(delta>0?'+':'')+delta].filter(Boolean).join(' · '):'';
  const challenge={...s,previous:a.type,lastCross:a.swung?a.type:s.lastCross,heroCount,bossCount,feedback};
  return {engineState:engine,effectiveTarget:Math.max(1,effectiveTarget+delta),challenge};
}
