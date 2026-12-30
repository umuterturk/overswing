import {startOpening, journeyActions, journeyRules, stepJourney} from '../src/external/overswingJourney.js';
import {signed, overswingPayout, stepOverswing} from '../src/external/engines.js';

export const profiles=['impatient commuter','story/exploration','cautious casual','risk-taker','strategic card gamer'];
export function choose(profile, r, actions, turn) {
  const d=r.encounter.engineState.deal, rules=journeyRules(r), bank=actions.find(a=>a.type==='bank'), flip=actions.find(a=>a.type==='flip'), cards=actions.filter(a=>a.type==='steer');
  if (actions.length===1) return actions[0];
  if (profile===0) return cards[0]||flip||bank;
  if (profile===1) return cards[(turn+r.runSeed)%Math.max(cards.length,1)]||bank||flip;
  if (profile===2 && bank) return bank;
  if (profile===3 && flip) return flip;
  const options=cards.map(a=>({a,n:d.S+signed(d.hand[a.index]),p:overswingPayout(stepOverswing(r.encounter.engineState,a,rules),rules)}));
  const safe=options.filter(x=>Math.abs(x.n)<=10);
  if (profile===2) return safe.sort((a,b)=>Math.abs(a.n)-Math.abs(b.n))[0]?.a||flip||bank||cards[0];
  if (profile===3) return options.sort((a,b)=>Math.abs(b.n)-Math.abs(a.n))[0]?.a||bank;
  const best=safe.sort((a,b)=>b.p-a.p||Math.abs(a.n)-Math.abs(b.n))[0];
  if(bank && (!best || best.p<=overswingPayout(r.encounter.engineState,rules)))return bank;
  return best?.a||flip||bank||cards[0];
}
export function simulate(profile,seed,decision=false){
  let r=startOpening(seed,undefined,decision), moves=0, snaps=0, forced=0, earlyBanks=0, retries=0, gates=0, choiceTurns=0;
  const gateMoves=[0,0,0],gateChoices=[0,0,0];
  for(let guard=0;guard<180;guard++){
    if(r.phase==='won')return {won:true,moves,snaps,forced,earlyBanks,retries,gates:3,choiceTurns,gateMoves,gateChoices};
    if(r.phase==='lost'||r.phase==='abandoned')break;
    if(r.phase==='retry_offer'){if(retries++>=2)break;r=stepJourney(r,{type:'REPLAY_GATE'});continue;}
    if(r.phase==='choosing_relic'){r=stepJourney(r,{type:'SKIP_RELIC'});continue;}
    const d=r.encounter.engineState.deal, index=r.encounterIndex;
    if(d.T>=r.encounter.effectiveTarget){gates=Math.max(gates,index+1);r=stepJourney(r,{type:'FINISH_GATE'});continue;}
    const actions=journeyActions(r);
    if(!actions.length)break;
    const a=choose(profile,r,actions,moves);
    if(!a)break;
    if(actions.length===1)forced++;else {choiceTurns++;gateChoices[index]++;}
    if(a.type==='bank'&&d.T+overswingPayout(r.encounter.engineState,journeyRules(r))<r.encounter.effectiveTarget)earlyBanks++;
    const n=stepJourney(r,{type:'PLAY',action:a});
    if(n===r)break;
    moves++;gateMoves[index]++;if(n.encounter.engineState.lastAction?.snap)snaps++;
    r=n;
  }
  return {won:false,moves,snaps,forced,earlyBanks,retries,gates,choiceTurns,gateMoves,gateChoices};
}
export function report(n=30){
  return profiles.map((name,p)=>({name,...Object.fromEntries([false,true].map(decision=>{
    const runs=Array.from({length:n},(_,i)=>simulate(p,1000+i,decision));
    const mean=k=>+(runs.reduce((sum,r)=>sum+r[k],0)/n).toFixed(2);
    return [decision?'decision':'baseline',{wins:runs.filter(r=>r.won).length,n,moves:mean('moves'),snaps:mean('snaps'),forced:mean('forced'),choices:mean('choiceTurns'),earlyBanks:mean('earlyBanks'),gates:mean('gates'),gateChoices:[0,1,2].map(i=>+(runs.reduce((s,r)=>s+r.gateChoices[i],0)/n).toFixed(2))}];
  }))}));
}
if(typeof process!=='undefined'&&process.argv[1]?.endsWith('simulate-decision-onboarding.mjs'))console.log(JSON.stringify(report(Number(process.argv[2])||30),null,2));
