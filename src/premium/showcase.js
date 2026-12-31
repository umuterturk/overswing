import {available} from '../studio/catalog.js';
import {bonus} from '../external/campaignBalance.js';
import {debugSession,gatePayout,journeyGateGoal,levelPreview,stepJourney} from '../external/overswingJourney.js';
import {simulate} from '../studio/simulator.js';

// Showcase takes precedence over reset links so a shared preview is always safe.
export function gameSession(search){
  const params=new URLSearchParams(search);
  if(!params.has('showcase'))return debugSession(search);
  const preview=debugSession('?level='+encodeURIComponent(params.get('showcase')));
  if(!preview)return null;
  const {level,progress}=preview;
  if(level===2&&params.get('snap')==='1'){
    // A♣ then 8♦ swing the pin to 7 right. The 2♦ lands safely at 9
    // while the 4♥ would go one past the limit. Use the real deal and pot.
    const fixture=levelPreview('?level=2',11);
    let run=stepJourney(fixture.run,{type:'SKIP_RELIC'});
    for(const card of [30,17]){
      const index=run.encounter.engineState.deal.hand.indexOf(card);
      run=stepJourney(run,{type:'PLAY',action:{type:'steer',index}});
    }
    return {level,run,progress:{...fixture.progress,seenScenes:['button:burn','hero:arrival']},
      view:'journey',temporary:true,showcase:true};
  }
  if(level===2&&params.get('burn')==='1'){
    // A real deal at −5 with a lone 5♥. No override to hand, deck or scoring.
    const fixture=levelPreview('?level=2',388);
    let run=stepJourney(fixture.run,{type:'SKIP_RELIC'});
    for(const card of [5,'flip',12,'flip',17,27,'flip',36,30,'flip']){
      const hand=run.encounter.engineState.deal.hand;
      const action=card==='flip'?{type:'flip'}:{type:'steer',index:hand.indexOf(card)};
      run=stepJourney(run,{type:'PLAY',action});
    }
    return {level,progress:fixture.progress,run,view:'journey',temporary:true,showcase:true};
  }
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
      // Simulated wins bypass settlement. Populate the temporary ledger
      // from the campaign's own payouts so the gold count has real values.
      if(result==='won'){
        const {run}=fixture;
        run.completedEncounters.forEach((row,encounterIndex)=>{
          const amount=gatePayout({...run,encounterIndex});
          row.coin=amount;
          run.treasuryEvents.push({id:run.runId+'|gate:'+encounterIndex,amount,lifetimeDelta:amount});
        });
        run.awards=[0,1,2];
        if(level%5===0){
          run.bossGold=bonus[level/5];
          run.treasuryEvents.push({id:run.runId+'|boss',amount:run.bossGold,lifetimeDelta:0});
        }
      }
      if(result==='retry')fixture.run.phase='retry_offer';
    }
    return {...fixture,level,passing:false,temporary:true,showcase:true};
  }
  return {...preview,temporary:true,showcase:true};
}
