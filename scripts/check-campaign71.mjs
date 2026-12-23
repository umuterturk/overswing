// Play through the shipping campaign with real cards, ordinary purchase commands and save restores.
import assert from 'node:assert/strict';
import * as J from '../src/external/overswingJourney.js';
import {strategyCommand} from './strategies.mjs';
import {seeded} from '../src/external/engines.js';
import {missions,missionFor} from '../src/external/campaignBalance.js';
import {recruit} from '../src/premium/recruitment.js';
const copy=v=>JSON.parse(JSON.stringify(v));
for(const style of ['adaptive','swing','cautious','flip']){
  let p=copy(J.EMPTY_JOURNEY_PROGRESS),seed=710000,steps=0,retries=0,restarts=0,done=0;
  for(let l=1;l<=30;l++){
    for(const [level,id] of [[11,'oracle'],[21,'reaper']])if(l===level)p=recruit(p,id);
    if(l===14||l===23)p=J.buyRoyal(p,l===14?'Q':'K');
    for(let n=0;n<100;n++){
      const rng=seeded(++seed);
      let r=l===1?J.startOpening(seed,p):J.resetJourneyAtLevel(p,null,l,seed,p.heroId).run;
      for(let t=0;t<1200;t++){
        let c;
        if(r.phase==='won'||r.phase==='lost')break;
        if(r.phase==='retry_offer'){
          if(l===1)c={type:'REPLAY_GATE'};
          else if(J.journeyCanRetry(r)){c={type:'BUY_RETRY'};retries++;}
          else c={type:'ACCEPT_DEFEAT'};
        }else if(J.canFinishGate(r))c={type:'FINISH_GATE'};
        else if(missions[missionFor(r)]&&!r.mission)c={type:'TOGGLE_MISSION'};
        else{
          c=strategyCommand(r,style,rng,true);
          if(c?.type==='BUY_RELIC'&&J.journeyRelicPrice(r,c.relicId)>J.journeyGoldBalance(r))c={type:'SKIP_RELIC'};
        }
        const next=J.stepJourney(r,c);
        assert.ok(next!==r,JSON.stringify({style,l,n,t,c,phase:r.phase}));
        r=next;steps++;
        if(t%15===0||r.phase!=='playing'){
          p=J.recordJourneyGold(p,r);
          r=J.restoreJourneyRun(copy(r),p);
          assert.ok(r);
          assert.equal(p.lifetimeGold,J.journeyGoldBalance(r),JSON.stringify({style,l,n,t}));
        }
      }
      assert.ok(['won','lost'].includes(r.phase));
      p=J.restoreJourneyProgress(copy(J.recordJourneyProgress(p,r)));
      if(r.phase==='won'){done++;break;}
      restarts++;
    }
    assert.equal(done,l);
  }
  console.log({style,done,steps,retries,restarts,gold:p.lifetimeGold});
}
