// Engine-only reproduction of the measured comparison, no browser or journey transitions.
import {newOverswing,overswingActions,overswingPayout,stepOverswing,signed} from '../src/external/engines.js';
import {openingDeal,openingRules,openingActions} from '../src/forge/opening.js';
import {profiles} from './simulate-decision-onboarding.mjs';
function select(profile,s,rules,actions,turn,seed){
  const d=s.deal,bank=actions.find(a=>a.type==='bank'),flip=actions.find(a=>a.type==='flip'),cards=actions.filter(a=>a.type==='steer');
  if(actions.length===1)return actions[0];
  if(profile===0)return cards[0]||flip||bank;
  if(profile===1)return cards[(turn+seed)%Math.max(cards.length,1)]||bank||flip;
  if(profile===2&&bank)return bank;
  if(profile===3&&flip)return flip;
  const opts=cards.map(a=>({a,n:d.S+signed(d.hand[a.index]),p:overswingPayout(stepOverswing(s,a,rules),rules)}));
  const safe=opts.filter(x=>Math.abs(x.n)<=10);
  if(profile===2)return safe.sort((a,b)=>Math.abs(a.n)-Math.abs(b.n))[0]?.a||flip||bank||cards[0];
  if(profile===3)return opts.sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))[0]?.a||bank;
  const best=safe.sort((a,b)=>b.p-a.p||Math.abs(a.n)-Math.abs(b.n))[0];
  if(bank&&(!best||best.p<=overswingPayout(s,rules)))return bank;
  return best?.a||flip||bank||cards[0];
}
export function gateSimulation(profile,seed,decision){
  let moves=0,snaps=0,forced=0,earlyBanks=0,gates=0,choices=[0,0,0],gateMoves=[0,0,0];
  for(let i=0;i<3;i++){
    let enc=openingDeal({engineState:newOverswing({seed:seed+i*100000})},i,decision);
    for(let t=0;t<100;t++){
      const s=enc.engineState,d=s.deal,rules=openingRules(i,enc);
      if(d.T>=enc.effectiveTarget){gates++;break;}
      const actions=openingActions({encounterIndex:i,encounter:enc},overswingActions(s,rules));
      if(!actions.length)break;
      const a=select(profile,s,rules,actions,moves,seed);
      if(!a)break;
      if(actions.length===1)forced++;else choices[i]++;
      if(a.type==='bank'&&d.T+overswingPayout(s,rules)<enc.effectiveTarget)earlyBanks++;
      const next=stepOverswing(s,a,rules);if(next===s)break;
      enc={...enc,engineState:next};moves++;gateMoves[i]++;if(next.lastAction?.snap)snaps++;
    }
    if(gates!==i+1)break;
  }
  return {gates,moves,snaps,forced,earlyBanks,choices,gateMoves};
}
const n=Number(process.argv[2])||30;
console.log(JSON.stringify(profiles.map((name,p)=>({name,...Object.fromEntries([false,true].map(decision=>{
  const rr=Array.from({length:n},(_,i)=>gateSimulation(p,1000+i,decision)),avg=f=>+(rr.reduce((sum,r)=>sum+f(r),0)/rr.length).toFixed(2);
  return [decision?'preview':'baseline',{wins:rr.filter(r=>r.gates===3).length,n,moves:avg(r=>r.moves),snaps:avg(r=>r.snaps),forced:avg(r=>r.forced),earlyBanks:avg(r=>r.earlyBanks),gateChoices:[0,1,2].map(i=>avg(r=>r.choices[i])),gateMoves:[0,1,2].map(i=>avg(r=>r.gateMoves[i]))}];
}))})),null,2));
