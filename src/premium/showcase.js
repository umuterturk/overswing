import {available} from '../studio/catalog.js';
import {debugSession,journeyGateGoal} from '../external/overswingJourney.js';
import {simulate} from '../studio/simulator.js';

// Showcase takes precedence over reset links so a shared preview is always safe.
export function gameSession(search){
  const params=new URLSearchParams(search);
  if(!params.has('showcase'))return debugSession(search);
  const preview=debugSession('?level='+encodeURIComponent(params.get('showcase')));
  if(!preview)return null;
  const {level,progress}=preview;
  if(params.get('boss')==='1')
    return {level,progress,view:'map',bossLevel:level,temporary:true,showcase:true};
  if(params.get('trials')==='1'&&available(level).daily)
    return {level,progress,view:'trials',temporary:true,showcase:true};
  const scene=params.get('hero');
  if(({warden:2,oracle:11,reaper:21})[scene]===level)
    return {level,progress,scene,run:null,view:'map',temporary:true,showcase:true};
  const result=params.get('result');
  const outcome=['won','retry','lost'].includes(result);
  const gate=outcome?3:Number(params.get('gate'));
  if([1,2,3].includes(gate)){
    const relics=['vault_seal','swing_coil','jacks_lantern']
      .slice(0,gate).filter(id=>id==='jacks_lantern'?level>=6:progress.discoveredRelicIds.includes(id));
    const fixture=simulate({level,gate,royals:progress.equippedRoyalIds,relics},outcome?(result==='won'?'won':'lost'):'gate');
    if(outcome){
      // Sample a close finish without changing the player's saved run.
      fixture.run.completedEncounters.forEach((row,i)=>{
        row.target=journeyGateGoal(fixture.run,i);
        row.finalScore=Math.round(row.target*(row.passed?[1.12,1.33,1.54][i]:.92));
        row.snaps=i===1?1:0;
      });
      if(result==='retry')fixture.run.phase='retry_offer';
    }
    return {...fixture,level,passing:false,temporary:true,showcase:true};
  }
  return {...preview,temporary:true,showcase:true};
}
