// node scripts/simulate-economy.mjs [campaigns per strategy] [first seed]
// Fixed policy for comparing revisions. Start after the scripted opening,
// keep 1,500 Gold in reserve when buying early access and finish at goal.
import {seeded} from '../src/external/engines.js';
import {ROYAL_PRICES} from '../src/external/overswingRoyals.js';
import {levelPreview,resetJourneyAtLevel,buyRoyal,canFinishGate,stepJourney,
  journeyCanRetry,journeyGoldBalance,journeyRelicPrice,recordJourneyGold,
  recordJourneyProgress} from '../src/external/overswingJourney.js';
import {strategyCommand} from './strategies.mjs';

const count=Number(process.argv[2]||100),first=Number(process.argv[3]||0);
function campaign(style,index){
  let profile=levelPreview('?level=2',1).progress;
  const stats={fees:0,queen:0,king:0,ending:null};
  for(let level=2;level<=12;level++){
    const id=level<9?'Q':'K';
    if(level>=6&&level<12&&!profile.ownedRoyalIds.includes(id)&&
       profile.lifetimeGold>=ROYAL_PRICES[id]+1500){
      profile=buyRoyal(profile,id);
      stats[id==='Q'?'queen':'king']++;
    }
    for(let attempt=0;attempt<6;attempt++){
      const seed=100000+1000*index+10*level+attempt,rng=seeded(seed);
      let {run}=resetJourneyAtLevel(profile,null,level,seed);
      for(let move=0;!['won','lost'].includes(run.phase);move++){
        if(move>=600)throw Error('Move limit '+seed);
        let cmd;
        if(run.phase==='retry_offer')cmd={type:journeyCanRetry(run)?'BUY_RETRY':'ACCEPT_DEFEAT'};
        else if(canFinishGate(run))cmd={type:'FINISH_GATE'};
        else cmd=strategyCommand(run,style,rng,true);
        if(cmd.type==='BUY_RELIC'&&journeyGoldBalance(run)<journeyRelicPrice(run))
          cmd={type:'SKIP_RELIC'};
        const next=stepJourney(run,cmd);
        if(next===run)throw Error(JSON.stringify({seed,style,cmd}));
        run=next;
      }
      stats.fees+=run.completedEncounters.reduce((sum,e)=>sum+(e.summonFee||0),0);
      profile=recordJourneyProgress(recordJourneyGold(profile,run),run);
      if(profile.lifetimeGold!==journeyGoldBalance(run))throw Error('Ledger mismatch '+seed);
      if(run.phase==='won')break;
      if(attempt===5)return stats;
    }
  }
  return {...stats,ending:profile.lifetimeGold};
}
for(const style of ['adaptive','swing','flip','cautious']){
  const rows=Array.from({length:count},(_,i)=>campaign(style,i+first));
  const balances=rows.map(r=>r.ending).filter(x=>x!==null).sort((a,b)=>a-b);
  const n=balances.length,sum=key=>rows.reduce((total,r)=>total+r[key],0);
  console.log(JSON.stringify({style,count,completed:n,queen:sum('queen'),king:sum('king'),
    meanFees:sum('fees')/count,medianEnding:n?(balances[(n-1)>>1]+balances[n>>1])/2:null}));
}
