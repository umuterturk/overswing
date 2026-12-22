import {debugSession} from '../external/overswingJourney.js';
import {simulate} from '../studio/simulator.js';

// Showcase takes precedence over reset links so a shared preview is always safe.
export function gameSession(search){
  const params=new URLSearchParams(search);
  if(!params.has('showcase'))return debugSession(search);
  const preview=debugSession('?level='+encodeURIComponent(params.get('showcase')));
  if(!preview)return null;
  const {level,progress}=preview;
  const gate=Number(params.get('gate'));
  if([1,2,3].includes(gate)){
    const relics=['vault_seal','swing_coil','jacks_lantern']
      .slice(0,gate).filter(id=>id==='jacks_lantern'?level>=6:progress.discoveredRelicIds.includes(id));
    const fixture=simulate({level,gate,royals:progress.equippedRoyalIds,relics},'gate');
    return {...fixture,level,passing:false,temporary:true,showcase:true};
  }
  return {...preview,temporary:true,showcase:true};
}
