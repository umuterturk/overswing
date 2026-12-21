import {campaignDeck} from "../src/forge/deals.js";
// Deterministic first attempts. No retries, purchases or knowledge of unseen cards.
// Run with node scripts/simulate-gates.mjs 1000 [baseline] [firstSeed].
import {newOverswing,overswingActions,overswingPayout,stepOverswing,overswingFinal,signed,seeded} from '../src/external/engines.js';
import {campaignLevel,campaignGoal,bossPenalty} from '../src/external/overswingCampaign.js';
import {journeySeed} from '../src/external/overswingJourney.js';

const n=Number(process.argv[2]||1000), baseline=process.argv[3]==='baseline',start=Number(process.argv[4]||1);
const styles=['beginner','intermediate','experienced'];
function choose(s,rules,k,rng){
  const d=s.deal,legal=overswingActions(s,rules);
  const bank=legal.find(a=>a.type==='bank'),flip=legal.find(a=>a.type==='flip');
  const steer=legal.filter(a=>a.type==='steer');
  const to=a=>d.S+signed(d.hand[a.index]);
  const safe=steer.filter(a=>Math.abs(to(a))<=(rules.snapLimit||10));
  const cross=safe.filter(a=>to(a)*d.S<0);
  const pick=list=>list[Math.floor(rng()*list.length)];
  const payout=overswingPayout(s,rules);
  if(bank&&(payout>=[260,530,950][k]||(!flip&&!safe.length)))return bank;
  if(cross.length&&rng()<[.52,.8,.97][k]){
    if(k===2)return cross.sort((a,b)=>Math.abs(to(b))-Math.abs(to(a)))[0];
    return pick(cross);
  }
  if(bank&&Math.abs(d.S)>=[7,6,4][k]&&payout>=[75,130,200][k])return bank;
  if(flip&&(!safe.length||!d.S||rng()<[.86,.79,.68][k]))return flip;
  if(safe.length)return k===0?pick(safe):safe.sort((a,b)=>(Math.abs(to(a))||20)-(Math.abs(to(b))||20))[0];
  return bank||flip||pick(steer);
}
function simulate(level,gate,i,k){
  const {rules}=campaignLevel(level),size=rules.maxHandSize||8;
  const seed=journeySeed(i,gate,'deck'),rng=seeded(seed^0x116bb1);
  let s=newOverswing({seed,initialHandSize:size,deckOverride:baseline?undefined:campaignDeck(seed,level,size)});
  let snaps=0;
  for(let step=0;s.status==='playing';step++){
    if(step>90)throw Error('stalled');
    s=stepOverswing(s,choose(s,rules,k,rng),rules);
    if(s.lastAction.snap)snaps++;
  }
  return [overswingFinal(s),snaps];
}
// Each tuple is [clear %, median score after SNAP penalties, average SNAPs].
for(let level=2;level<=Number(process.argv[5]||5);level++)for(let k=0;k<3;k++){
  const out=[];
  for(let gate=0;gate<3;gate++){
    const target=baseline?Math.round([800,1800,3000][gate]*campaignLevel(level).targetScale):campaignGoal(level,gate);
    const rows=Array.from({length:n},(_,i)=>simulate(level,gate,start+i,k));
    const scores=rows.map(([score,snaps])=>score-(gate===2?(baseline?200:bossPenalty(level))*snaps:0)).sort((a,b)=>a-b);
    const pct=100*scores.filter(v=>v>=target).length/n;
    out.push([pct,scores[Math.floor(n/2)],(rows.reduce((a,r)=>a+r[1],0)/n).toFixed(1)]);
  }
  console.log(level,styles[k],JSON.stringify(out));
}
