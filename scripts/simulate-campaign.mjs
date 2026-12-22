// Usage: node scripts/simulate-campaign.mjs [sample count] [first seed] [level]
// Same deals across policies. One attempt per level, no retry or deck-order information.
import {seeded} from '../src/external/engines.js';
import {startOpening,startJourney,levelPreview,stepJourney,journeySeed} from '../src/external/overswingJourney.js';
import {styles,strategyCommand} from './strategies.mjs';
const count=Number(process.argv[2]||500),first=Number(process.argv[3]||1);
function attempt(seed,level,style,assisted,stats){
  let run=level===1?startOpening(seed):assisted?levelPreview('?level='+level,seed).run:
    startJourney(seed,0,level,[],{campaign:true,scoringVersion:1});
  const rng=seeded(journeySeed(seed,0,'policy'));
  for(let moves=0;moves<240;moves++){
    const cmd=strategyCommand(run,style,rng,assisted);
    const next=stepJourney(run,cmd);
    if(next===run)throw Error(JSON.stringify({seed,level,style,cmd}));
    if(cmd.action?.type==='summon')stats.summons++;
    if(cmd.type==='USE_WILD')stats[cmd.wildId]++;
    if(next.completedEncounters.length>run.completedEncounters.length){
      const gate=run.encounterIndex;
      if(Object.keys(next.encounter.relicUses).length)stats.relics++;
      stats.reached[gate]++;
      if(next.completedEncounters.at(-1).passed)stats.cleared[gate]++;
    }
    if(['won','retry_offer','lost'].includes(next.phase))return;
    run=next;
  }
  throw Error('Move limit '+seed);
}
for(let level=Number(process.argv[4]||1);level<=Number(process.argv[4]||12);level++){
  for(const style of styles.filter(s=>!process.argv[5]||s===process.argv[5]))for(const assisted of [false,true]){
    const stats={level,style,assisted,count,reached:[0,0,0],cleared:[0,0,0],
      relics:0,summons:0,shield:0,polarity:0,shuffle:0};
    for(let i=0;i<count;i++)attempt(first+i,level,style,assisted,stats);
    console.log(JSON.stringify(stats));
  }
}
