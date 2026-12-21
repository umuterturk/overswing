// node scripts/simulate-recovery.mjs [samples] [first seed] [level]
// Compare paid retries to replaying the original deck on identical first losses.
// No extra gold, restarts, reveal purchase or assumption that people follow hints.
import {seeded} from '../src/external/engines.js';
import {levelPreview,stepJourney,journeySeed,journeyCanRetry} from '../src/external/overswingJourney.js';
import {styles,strategyCommand} from './strategies.mjs';

const n=Number(process.argv[2]||200),start=Number(process.argv[3]||24001);
function play(run,style,stats){
  let rng,stream;
  for(let i=0;i<800;i++){
    if(run.phase==='won')return run;
    if(run.phase==='retry_offer'){
      if(!stats||!journeyCanRetry(run))return run;
      if(stats.variant==='original')run={...run,gateLosses:[0,0,0]};
      run=stepJourney(run,{type:'BUY_RETRY'});
      stats.attempts[run.retryCount-1]++;
    }
    const key=(run.shopForGate??run.encounterIndex)+'/'+run.retryCount;
    if(key!==stream){stream=key;rng=seeded(journeySeed(run.runSeed,key,'policy'));}
    const cmd=strategyCommand(run,style,rng,true);
    const next=stepJourney(run,cmd);
    if(next===run)throw Error(JSON.stringify({style,cmd,key,seed:run.runSeed}));
    if(stats){
      if(cmd.action?.type==='summon')stats.summons++;
      if(cmd.type==='USE_WILD')stats.wilds++;
      if(next.completedEncounters.length>run.completedEncounters.length){
        if(Object.keys(next.encounter.relicUses).length)stats.relics++;
        if(run.retryCount&&next.completedEncounters.at(-1).passed)stats.passes[run.retryCount-1]++;
      }
    }
    run=next;
  }
  throw Error('Move limit');
}
for(let level=Number(process.argv[4]||2);level<=Number(process.argv[4]||12);level++){
  for(const style of styles){
    const rows=['original','progressive'].map(variant=>({level,style,variant,n,first:0,final:0,
      attempts:[0,0,0],passes:[0,0,0],summons:0,wilds:0,relics:0}));
    for(let i=start;i<start+n;i++){
      const first=play(levelPreview('?level='+level,i).run,style);
      for(const stats of rows){
        if(first.phase==='won')stats.first++;
        if(play(first,style,stats).phase==='won')stats.final++;
      }
    }
    rows.forEach(row=>console.log(JSON.stringify(row)));
  }
}
