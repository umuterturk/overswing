import Homecoming from '../premium/Homecoming.jsx';
import {reduced} from '../forge/Effects.jsx';
import {restoreHeroes,recruit} from '../premium/recruitment.js';
import Insignia from '../forge/Insignia.jsx';
import {OutcomeArt, RunDetails} from '../forge/Outcomes.jsx';
import {resultFacts} from '../forge/results.js';
import {storyChapter,STORY_LEVELS} from '../premium/story.js';
import Studio from '../studio/Studio.jsx';
import {available,debugStart,victories,catalog} from '../studio/catalog.js';
import {Cinematic} from '../studio/Cinematic.jsx';
import {simulate} from '../studio/simulator.js';
import Hall,{TrialResult} from '../premium/Hall.jsx';
import {bossFor,encounterDescription} from './overswingEncounters.js';
import {gameSession} from '../premium/showcase.js';
import {builds,chronicle} from '../premium/codex.js';
import {missionFor,bosses,stageRules} from './campaignBalance.js';
import {startChallenge,journeyRelicPrice,journeyGateGoal,journeyRerollPrice} from './overswingJourney.js';
import {recoveryTier} from '../forge/deals.js';
import {GatePassage} from '../forge/Gates.jsx';
import Discovery from '../forge/Discovery.jsx';
import Victory from '../forge/Victory.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import ForgeHome from '../forge/ForgeHome.jsx';
import {GateResult} from '../forge/Forge.jsx';
import {startOpening,starterOptions,exitJourney,canFinishGate} from './overswingJourney.js';
import {bossConfig} from './overswingCurses.js';
import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import OverswingPlay from './OverswingPlay.jsx';
import OverswingCampaignMap,{prepareReturnRoute} from './OverswingCampaignMap.jsx';
import OverswingMarket from './OverswingMarket.jsx';
import OverswingGateBriefing from './OverswingGateBriefing.jsx';
import {opponentForLevel} from './overswingEnemies.js';
import OverswingEnemyIntro,{enemyArtUrl} from './OverswingEnemy.jsx';

import ExitLevel from '../forge/ExitLevel.jsx';
import GameIcon from '../forge/GameIcon.jsx';
import {burnGoldSpent} from './overswingJourney.js';
import useOverswingSound from './useOverswingSound.js';
import OverswingSoundControls from './OverswingSoundControls.jsx';
import {potCrackForAction} from './overswingFeedback.js';
import GoldAmount from './GoldCoin.jsx';
import {comboLevel,goalFactor} from './overswingCombos.js';
import OverswingPurchaseFlight from './OverswingPurchaseFlight.jsx';
import {purchaseFlightPoints} from './overswingPurchaseGeometry.js';
import {campaignNextLevel,campaignLevel,campaignRuleLabels} from './overswingCampaign.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from './overswingJourneyContent.js';
import {
  startJourney,stepJourney,isValidJourney,recordJourneyProgress,
  EMPTY_JOURNEY_PROGRESS,validJourneyProgress,journeyRunScore,recordJourneyGold,
  journeyGoldBalance,journeyRetryPrice,
  journeyCanRetry,RETRY_PRICE_RATES,restoreJourneyProgress,restoreJourneyRun,
  journeyCanUseWild,tacticOffer,journeyWildBalance,buyRoyal,buyMarketWild,toggleRoyalEquipped,marketWildPrice,resetJourneyAtLevel
} from './overswingJourney.js';
import {ROYAL_PRICES} from './overswingRoyals.js';
import {WILD_RULES} from './overswingWilds.js';
import './overswingJourney.css';
import './overswingVisualFix.css';

const RUN_KEY='card-game-lab.overswing.journey.v1';
const PROFILE_KEY='card-game-lab.overswing.journey-profile.v1';

function WildReward({run,onPick}){
  const options=starterOptions(run.levelNumber,run.mastered);
  if(options.length===1){
    const id=options[0],card=WILD_RULES[id];
    return <main className="forge spoils">
      <section className="starter solo">
        <p>WILD CARD UNLOCKED</p>
        <div className="starterIcon"><AbilityIcon kind={id}/></div>
        <h2>{card.name}</h2>
        <div>{card.description}</div>
        <button type="button" className="oj-wild-reward-option" onClick={()=>onPick(id)}>TAKE ×1</button>
      </section>
    </main>;
  }
  return <main className="forge spoils">
    <section className="starter">
    <p>LEVEL {run.levelNumber}</p>
    <h2>CHOOSE A WILD CARD</h2>
    <div className="oj-wild-reward-options">{options.map(id=>
      <button type="button" key={id} className="oj-wild-reward-option"
        onClick={()=>onPick(id)}>
        <span className="oj-wild-reward-symbol" aria-hidden="true"><AbilityIcon kind={id}/></span>
        <strong>{WILD_RULES[id].name}</strong>
        <small>{WILD_RULES[id].description}</small>
        <b>TAKE ×1</b>
      </button>)}</div>
  </section></main>;
}
function readSaved(key){
  try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}
}
function Recap({run,onMenu,onReplay}){
  const {moment}=resultFacts(run);
  return <main className="forge hall ashes outcome recap">
    <OutcomeArt scene="broken" extinguish={false}/>
    <small>LEVEL {run.levelNumber} · {opponentForLevel(run.levelNumber).name}</small>
    <h1>RUN ENDED</h1>
    {moment&&<p>{moment}</p>}
    <div className="ashesRows">{run.completedEncounters.map((row,i)=>
      <div key={row.id} className={row.passed?'passed':'missed'}>
        <span>GATE {i+1}</span>
        <span>{row.coin!=null?'✦ '+row.finalScore:<GoldAmount value={row.finalScore}/>} / {row.target}</span>
      </div>)}
    </div>
    {run.goldSpent>0&&<small>BURNS {burnGoldSpent(run)} · RETRIES {run.retryGoldSpent} · OTHER {run.goldSpent-run.retryGoldSpent-burnGoldSpent(run)}</small>}
    <small>NET GOLD · AFTER FEES AND PURCHASES</small>
    {run.bossGold>0&&<small>BOSS REWARD +{run.bossGold} GOLD</small>}
    <h2><GoldAmount value={journeyRunScore(run)} size="lg"/></h2>
    <div className="hallLoadout">{run.relicIds.map(id=><GameIcon key={id} kind={id}/>)}</div>
    <button className="hallAction" onClick={onReplay}>REPLAY LEVEL {run.levelNumber}</button>
    <div className="outcomeNav"><RunDetails run={run}/><button className="hallBack" onClick={onMenu}>LEVEL MAP</button></div>
  </main>;
}
function RetryOffer({run,onRetry,onDecline,pendingPurchase=null}){
  const available=journeyCanRetry(run),remaining=RETRY_PRICE_RATES.length-run.retryCount;
  const last=run.completedEncounters.at(-1),price=journeyRetryPrice(run);
  const tier=recoveryTier(run.levelNumber,run.gateLosses?.[run.encounterIndex]);
  const banks=run.encounter.engineState.deal.bankCount;
  const tip=banks>=3&&last.finalScore/banks<200?
    'Banking often shrinks your hand. Try chaining two crossings before you bank.':
    last.snaps>=2?'Near the limit, steer toward zero before you flip.':
    'Cross zero with a hand card. Landing exactly on zero resets your multipliers.';
  const reigniting=pendingPurchase==='retry';
  return <main className="forge hall ashes outcome retry">
    <OutcomeArt scene="broken" ignite={reigniting}/>
    <small>{run.mode==='daily'?'DAILY TRIAL':run.mode==='endless'?'WAVE '+run.wave:'LEVEL '+run.levelNumber} · GATE {run.encounterIndex+1} OF 3</small>
    <h1 aria-live="polite">{reigniting?'THE FORGE REKINDLES':'THE FLAME FADES'}</h1>
    <h2>{last.coin!=null?'✦ '+last.finalScore:<GoldAmount value={last.finalScore}/>} / {last.target}</h2>
    <small className="shortfall">{resultFacts(run).gap.toLocaleString('en-US')} SHORT OF TARGET</small>
    {run.encounter.missed?<p className="missedBank" aria-label={'Last missed bank, '+run.encounter.missed+' points before SNAP'}>
      <span>BANK ✦ +{run.encounter.missed.toLocaleString('en-US')}</span> <i aria-hidden="true">›</i> SNAP
    </p>:<p>{tip}</p>}
    <div className="ashesRows">
      <div><span>{run.campaign?'YOUR GOLD':'TRIAL GOLD'}</span>
      <strong data-oj-treasury><GoldAmount value={journeyGoldBalance(run)}/></strong></div>
      <div><span>RETRIES LEFT</span><strong>{remaining} / {RETRY_PRICE_RATES.length}</strong></div>
    </div>
    <small style={{visibility:reigniting?"hidden":"visible"}}>{!remaining?'NO RETRIES LEFT':!available?'NOT ENOUGH GOLD TO RETRY':
      run.balance71?'NEXT TARGET ✦ '+journeyGateGoal(run,run.encounterIndex):tier?'BALANCED HAND · KEEP YOUR BUILD':'SAME DECK · KEEP YOUR BUILD'}</small>
    {remaining>0&&<button className="hallAction" type="button" onClick={e=>onRetry(e.currentTarget)} disabled={!available||!!pendingPurchase}>
      {price?<>RETRY GATE · <GoldAmount value={price}/></>:'RETRY GATE · FREE'}
    </button>}
    <button className="hallBack" type="button" onClick={onDecline} disabled={!!pendingPurchase}>END RUN</button>
  </main>;
}
// Separate from Campaign so the demo never mounts save or progression effects.
function RestrictionPreview({fullView}) {
  const [{run}] = useState(() => simulate({level:6, royals:['J']}, 'gate'));
  const [take, replay] = useState(0);
  const sound = useOverswingSound(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const portrait = new Image();
    portrait.src = enemyArtUrl(run.levelNumber);
    portrait.decode().catch(()=>{}).then(()=>setReady(true));
  }, [run]);
  return <div className="restrictionPreview">
    <div className="oj-shell oj-playing" inert>
      {ready && <OverswingPlay key={take} journey={run} s={run.encounter.engineState}
        fullView={fullView} sound={sound} restrictionPreview />}
    </div>
    <nav aria-label="Restriction preview">
      <a href="./">EXIT</a>
      <span>BOSS RESTRICTIONS</span>
      <button onClick={()=>{sound.unlock(); replay(n=>n+1);}}>REPLAY</button>
    </nav>
  </div>;
}

export default function OverswingJourney({fullView=false}){
  const [debug]=useState(()=>debugStart(window.location.search));
  const [simulation,replace]=useState(null);
  if (new URLSearchParams(window.location.search).get('showcase') === 'restrictions')
    return <RestrictionPreview fullView={fullView}/>;
  return <Campaign key={simulation?.serial||0} fullView={fullView} simulation={simulation} debug={debug}
    reset={(fixture,action)=>replace({fixture,action,serial:(simulation?.serial||0)+1})}/>;
}
function Campaign({fullView,debug,simulation,reset}){
  const [preview]=useState(()=>debug?{...(simulation?.fixture||simulate({level:1},'start')),temporary:true}
    :gameSession(window.location.search));
  // New campaign runs use decision-first onboarding; keep the isolated legacy demo for comparison.
  const decisionOpening=!preview?.temporary||new URLSearchParams(window.location.search).get('decision')==='1';
  const [scene,showScene]=useState(()=>preview?.scene?{id:preview.scene,after:()=>{}}:null);
  const [newTab,highlight]=useState(null);

  const [exitTo,setExitTo]=useState(null);
  const [view,setView]=useState(preview?.view||'journey');
  const [saveFailure,setSaveFailure]=useState(false);
  const [introVisible,setIntroVisible]=useState(false);
  const [briefingReady,setBriefingReady]=useState(true);
  const [entering,setEntering]=useState(false);
  const [passing,setPassing]=useState(!!preview?.passing);
  const [bankTransition,setBankTransition]=useState(false);
  const [lossTransition,setLossTransition]=useState(false);
  const [purchaseFlight,setPurchaseFlight]=useState(null);
  const [pendingPurchase,setPendingPurchase]=useState(null);
  const purchaseLock=useRef(false),purchaseTimers=useRef([]);
  const launchPurchase=(target,price,label,key,commit)=>{
    if(purchaseLock.current)return;
    const points=purchaseFlightPoints(target,document);
    if(!points){commit();return;}
    purchaseLock.current=true;
    setPendingPurchase(key);
    setPurchaseFlight({...points,price,label,serial:Date.now()});
    purchaseTimers.current.forEach(window.clearTimeout);
    purchaseTimers.current=[
      window.setTimeout(()=>{
        commit();
        purchaseLock.current=false;
        setPendingPurchase(null);
      },1180),
      window.setTimeout(()=>setPurchaseFlight(null),1450)
    ];
  };
  useEffect(()=>()=>purchaseTimers.current.forEach(window.clearTimeout),[]);
  const sound=useOverswingSound(!!debug);
  // The cinematic image remains mounted in exactly the same position while
  // PREPARE fades away and the gate rules/relic controls fade in below it.
  const [progress,setProgress]=useState(()=>{
    if(preview?.progress)return restoreHeroes(preview.progress);
    const saved=readSaved(PROFILE_KEY);
    const profile=restoreJourneyProgress(saved,readSaved(RUN_KEY));
    return restoreHeroes(saved&&!saved.ownedHeroIds?{...profile,ownedHeroIds:undefined}:profile);
  });
  useEffect(()=>{
    document.documentElement.dataset.finish=progress.finishId||'original';
    return ()=>{delete document.documentElement.dataset.finish;};
  },[progress.finishId]);
  const [run,setRun]=useState(()=>preview?preview.run||null:restoreJourneyRun(readSaved(RUN_KEY),progress));
  const [lastWin,setLastWin]=useState(null);
  // Animation is ephemeral. The completed run and any story waiting to be
  // read are already persisted before the first frame of the map sequence.
  const [arrival,setArrival]=useState(null);
  const returning=arrival!==null;
  const pendingStory=!!progress.pendingStoryRun&&progress.pendingStoryRun===run?.runId;
  useEffect(()=>{
    if(run&&run.phase!=='won')setLastWin(null);
  },[run?.phase]);
  const [selectedLevel,setSelectedLevel]=useState(()=>
    campaignNextLevel(progress.clearedChapterIds));
  const [bossLevel,setBossLevel]=useState(preview?.bossLevel);
  const activeJourney=!!run&&!['won','lost','abandoned'].includes(run.phase);
  const sceneLevel=run&&(activeJourney||view==='journey')?run.levelNumber:selectedLevel;
  const activeChapter=storyChapter(sceneLevel)?.index??0;
  useEffect(()=>{
    if(view==='market'){sound.setAtmosphere('market',activeChapter);return;}
    if(introVisible){sound.setAtmosphere('cinematic',activeChapter);return;}
    if(view==='journey'&&run?.phase==='playing'){
      sound.setAtmosphere(run.encounterIndex+1,storyChapter(run.levelNumber)?.index);return;
    }
    sound.setAtmosphere('menu',activeChapter);
  },[view,activeChapter,introVisible,run?.phase,run?.encounterIndex,run?.levelNumber]);

  // Only score transitions, never re-award a restored result on mount.
  const previousRun=useRef(run);
  useEffect(()=>{
    const prev=previousRun.current;
    previousRun.current=run;
    if(!run||prev?.phase!=='playing'||prev.runSeed!==run.runSeed)return;
    if(run.wildShieldArmed&&!prev.wildShieldArmed)sound.play({type:'shield'});
    if(run.phase==='retry_offer')sound.play({type:'defeat'});
    if(run.phase==='choosing_relic')sound.play({type:'clear'});
    if(run.phase==='won')sound.play({type:'boss'});
  },[run]);

  useEffect(()=>setSelectedLevel(campaignNextLevel(progress.clearedChapterIds)),
    [progress.clearedChapterIds]);
  // Keep the music calm on reward screens and after successful gates. The
  // action SFX and BANK coin celebration are independent from this reset.
  useEffect(()=>{
    if(!run||run.phase!=='playing')sound.setTension(.06,{goalMet:true});
  },[run?.phase,run?.runSeed]);
  // Keep the board visible for the coin fountain before entering a gate shop
  // or final result. It doesn't delay scoring, persistence, or game rules.
  useEffect(()=>{
    if(!bankTransition)return;
    const timer=window.setTimeout(()=>setBankTransition(false),1450);
    return ()=>window.clearTimeout(timer);
  },[bankTransition,run?.encounter?.engineState?.lastAction]);
  // Keep the board visible until the glass fracture animation completes.
  useEffect(()=>{
    if(!lossTransition)return;
    const timer=window.setTimeout(()=>setLossTransition(false),1450);
    return ()=>window.clearTimeout(timer);
  },[lossTransition,run?.encounter?.engineState?.lastAction]);
  // Consume a level jump once. A reload must resume play rather than reset it.
  const resetPending=useRef(!!preview);
  useEffect(()=>{
    if(preview?.temporary)return;
    try{
      if(run)localStorage.setItem(RUN_KEY,JSON.stringify(run));
      else localStorage.removeItem(RUN_KEY);
      localStorage.setItem(PROFILE_KEY,JSON.stringify(progress));
      if(resetPending.current){
        const url=new URL(window.location.href);
        for(const key of ['level','opening','market','gold','royals'])url.searchParams.delete(key);
        window.history.replaceState(window.history.state,'',url.href);
        resetPending.current=false;
      }
      setSaveFailure(false);
    }catch{setSaveFailure(true);}
  },[run,progress]);
  useEffect(()=>{
    if(run)setProgress(current=>chronicle(recordJourneyGold(current,run),run,journeyRunScore(run)));
  },[run]);
  const freshWin=useRef(false);
  useEffect(()=>{
    freshWin.current=run?.phase==='won'&&run.mode==='campaign'&&
      run.levelNumber===campaignNextLevel(progress.clearedChapterIds)&&
      !progress.clearedChapterIds.includes(campaignLevel(run.levelNumber).id);
    if(run&&['won','lost','abandoned'].includes(run.phase)){
      setProgress(current=>{
        const result=recordJourneyProgress(current,run);
        // Persist the pending page with the first clear. Reloading a win
        // may resume its story, but a replay must not queue it again.
        const first=run.phase==='won' && run.mode==='campaign' &&
          STORY_LEVELS.includes(run.levelNumber) &&
          !current.clearedChapterIds.includes(campaignLevel(run.levelNumber).id) &&
          !(run.levelNumber===1&&current.clearedChapterIds.includes('last_flame_v1'));
        return first ? {...result,pendingStoryRun:run.runId} : result;
      });
    }
    // Prepare once per victory, including a saved story on reload. Persisting
    // pendingStoryRun must not recreate the paintings and full-size pipe buffers.
    if(run?.phase==='won'&&run.mode==='campaign'&&!reduced()&&(freshWin.current||pendingStory))
      return prepareReturnRoute(run.levelNumber);
  },[run?.phase,run?.runId]);
  const remember=id=>setProgress(p=>({...p,seenScenes:[...new Set([...(p.seenScenes||[]),id])]}));
  const show=(id,after,options={})=>{
    if(!id||progress.seenScenes?.includes(id)){after();return}
    showScene({id,after,...options});
  };
  const finishScene=()=>{
    showScene(null);
    scene.after();
    remember(scene.id);
  };
  const hire=id=>{
    if(activeJourney)return false;
    const next=recruit(progress,id);
    if(!next.ownedHeroIds.includes(id)||next.heroId!==id)return false;
    sound.unlock();
    setProgress(p=>recruit(p,id));
    return true;
  };
  const begin=(level=selectedLevel,hero=progress.heroId)=>{
    const restarted=resetJourneyAtLevel(progress,run,level,Date.now(),hero);
    if(!restarted)return false;
    setProgress(restarted.progress);
    setRun(restarted.run);
    setBankTransition(false);
    setLossTransition(false);
    setView('journey');
    return true;
  };
  const enterLevel=(level,hero)=>{
    if(level===1){
      sound.unlock();setRun(startOpening(Date.now(),progress,decisionOpening));setPassing(true);setView('journey');return;
    }
    if(!begin(level,hero||progress.heroId))return;
    sound.unlock();
    sound.setAtmosphere('cinematic');
    setBriefingReady(false);
    setIntroVisible(true);
  };
  const enterChallenge=(mode,discardId)=>{
    if(!access[mode]||activeJourney)return;
    sound.unlock();
    const next=mode==='endless'&&run?.mode==='endless'&&run.phase==='won'&&view==='journey'
      ?stepJourney(run,{type:'CONTINUE_ENDLESS',discardId})
      :startChallenge(mode,progress.heroId);
    setRun(next);setBankTransition(false);setLossTransition(false);setPassing(false);
    setView('journey');setBriefingReady(false);setIntroVisible(true);
    sound.setAtmosphere('cinematic');
  };
  const play=action=>{
    if(action?.type==='finishGate'){
      setBankTransition(false);
      setRun(current=>stepJourney(current,{type:'FINISH_GATE'}));
      return;
    }
    if(action?.type==='bank')setBankTransition(true);
    if(run&&action?.type!=='bank'){
      const next=stepJourney(run,{type:'PLAY',action});
      if(next!==run&&potCrackForAction(next.encounter?.engineState?.lastAction))
        setLossTransition(true);
    }
    // The first lesson has no 'keep playing' decision. Secure its reward
    // now, even if the player closes the app during the score animation.
    const opensGate = run?.encounter?.pairedOpening && action?.type === 'bank';
    if (opensGate) setPassing(true);
    setRun(current => {
      if (!current) return current;
      const next = stepJourney(current, {type:'PLAY', action});
      return opensGate && canFinishGate(next) ? stepJourney(next, {type:'FINISH_GATE'}) : next;
    });
  };
  useEffect(()=>{
    if(!['bank','snap'].includes(simulation?.action))return;
    const timer=setTimeout(()=>play({type:simulation.action==='bank'?'bank':'flip'}),700);
    return ()=>clearTimeout(timer);
  },[]);
  const useWild=(wildId,index,target)=>{
    if(!journeyCanUseWild(run,wildId))return;
    const {price}=tacticOffer(run,wildId);
    const label={shield:'SHIELD ARMED',shuffle:'SHUFFLED',polarity:'REVERSED'}[wildId];
    launchPurchase(target,price,label,'activate:'+wildId,()=>setRun(current=>{
      if(current!==run)return current;
      return stepJourney(current,{type:'USE_WILD',wildId,index});
    }));
  };
  const useBurn=(index,card)=>{
    if(purchaseLock.current)return false;
    const next=stepJourney(run,{type:'BURN',index,card});
    if(next===run)return false;
    setRun(next);
    return true;
  };
  const claimWild=wildId=>{
    sound.unlock();
    setRun(current=>current?stepJourney(current,{type:'CHOOSE_WILD',wildId}):current);
  };
  const buy=relicId=>{
    if(purchaseLock.current||run?.phase!=='choosing_relic'||!run.offeredRelicIds.includes(relicId))return;
    if(journeyRelicPrice(run,relicId)>journeyGoldBalance(run))return;
    const earned=builds.find(b=>b.ids.includes(relicId)&&!progress.codex?.found?.includes(b.name)&&
      b.ids.every(id=>id===relicId||run.relicIds.includes(id)));
    const sealId=earned&&access.sets&&'seal'+builds.indexOf(earned);
    const pass=()=>setPassing(true);
    const revealSet=()=>show(sealId,pass);
    if(progress.discoveredRelicIds.includes(relicId))revealSet();
    else show(relicId,revealSet);
    setIntroVisible(false);
    setRun(current=>current?stepJourney(current,{type:'BUY_RELIC',relicId}):current);
  };
  const reroll=target=>{
    if(run.refresh&&journeyRerollPrice(run))return setRun(current=>stepJourney(current,{type:'REROLL_RELICS'}));
    const price=journeyRerollPrice(run);
    if(!price||journeyGoldBalance(run)<price)return;
    launchPurchase(target,price,'NEW RELICS','reroll',
      ()=>setRun(current=>current?stepJourney(current,{type:'REROLL_RELICS'}):current));
  };
  const skip=()=>{
    if(purchaseLock.current)return;
    setPassing(!run.encounter?.pairedOpening);
    setIntroVisible(false);
    setRun(current=>current?stepJourney(current,{type:'SKIP_RELIC'}):current);
  };
  const buyRetry=target=>{
    if(!journeyCanRetry(run))return;
    sound.play({type:'forgeHit'});
    if(!journeyRetryPrice(run))return setRun(current=>stepJourney(current,{type:'BUY_RETRY'}));
    launchPurchase(target,journeyRetryPrice(run),'GATE REPLAY','retry',
      ()=>setRun(current=>current?stepJourney(current,{type:'BUY_RETRY'}):current));
  };
  const acceptDefeat=()=>{
    if(purchaseLock.current)return;
    setRun(current=>current?stepJourney(current,{type:'ACCEPT_DEFEAT'}):current);
  };
  const purchaseRoyal=(id,target)=>{
    const price=ROYAL_PRICES[id];
    if(price==null||progress.ownedRoyalIds.includes(id)||progress.lifetimeGold<price||activeJourney)return;
    if(price===0){setProgress(current=>buyRoyal(current,id));return;}
    launchPurchase(target,price,'ROYAL ACQUIRED','royal:'+id,
      ()=>setProgress(current=>buyRoyal(current,id)));
  };
  const toggleRoyal=id=>{if(!activeJourney)setProgress(current=>toggleRoyalEquipped(current,id));};
  const purchaseWild=(id,target)=>{
    const price=marketWildPrice(progress,id);
    if(!price||progress.lifetimeGold<price||activeJourney)return;
    launchPurchase(target,price,'WILD +1','wild:'+id,
      ()=>setProgress(current=>buyMarketWild(current,id)));
  };
  const challenge=run?.mode==='daily'||run?.mode==='endless';
  const frontier=campaignNextLevel(progress.clearedChapterIds);
  const access=available(frontier);
  const today=new Date().toISOString().slice(0,10);
  const [freshTrial,setFreshTrial]=useState(false);
  useEffect(()=>{
    if(view!=='map'||!access.daily||progress.lastTrialDay===today)return;
    setFreshTrial(!!progress.lastTrialDay);
    setProgress(p=>({...p,lastTrialDay:today}));
  },[view,access.daily,today]);
  const complete=progress.clearedChapterIds.includes('the_last_flame');

  const collection=frontier>=12?'styles':frontier>=9?'sets':frontier>=7?'market':
    access.codex&&progress.discoveredRelicIds.length?'codex':null;
  const discovery=!preview?.showcase&&(debug||preview?.level!==frontier)&&collection&&
    !progress.seenScenes?.includes(collection)&&catalog[collection].level>=frontier-1?collection:null;
  const collectionTab=discovery==='market'?'market':'codex';

  // All campaign wins settle on the map. Only the player's subsequent
  // choice may start a run or charge a hero's entry fee.
  const finishReturn=()=>{
    setArrival(null);
    setLastWin(run);
    setSelectedLevel(frontier);
    const toMap=()=>{setRun(null);setView('map');};
    const id=victories[run.levelNumber];
    const tab=({oracle:'heroes',reaper:'heroes',daily:'daily',endless:'daily',crown:'codex'})[id];
    if(id==='dawn'&&pendingStory){
      highlight('codex');
      remember(id);
      toMap();
    }else if(id&&id!=='dawn'&&run.levelNumber+1===frontier&&!progress.seenScenes?.includes(id)){
      show(id,()=>{if(tab)highlight(tab);toMap();});
    }else if(discovery){
      // Complete the unlock before enabling the map, avoiding a tappable
      // frame between the end of the camera move and the reveal.
      show(discovery,()=>{highlight(collectionTab);toMap();});
    }else toMap();
    if(pendingStory)setProgress(current=>({...current,pendingStoryRun:null}));
  };
  const returnHome=()=>{
    if(returning)return;
    if(reduced()){finishReturn();return;}
    const first=freshWin.current||pendingStory;
    setSelectedLevel(frontier);
    setArrival(!first?'replay':complete?'dawn':'ember');
  };
  useEffect(()=>{
    if(view==='map'&&!activeJourney&&!scene&&discovery)show(discovery,()=>highlight(collectionTab));
  },[view,frontier,activeJourney]);
  const askExit=(destination='map')=>{
    if(!purchaseLock.current)setExitTo(destination);
  };
  const leave=()=>{
    if(!exitTo||purchaseLock.current)return;
    setProgress(current=>exitJourney(current,run));
    setRun(null);setPassing(false);setIntroVisible(false);setBriefingReady(false);
    setBankTransition(false);setLossTransition(false);setView(exitTo);setExitTo(null);
  };
  const pause=()=>{setIntroVisible(false);setBriefingReady(true);setView('map');setExitTo(null);};
  const starting=view==='journey'&&run?.phase==='choosing_relic'&&run.shopForGate===0;
  const gate=run?(run.shopForGate??run.encounterIndex+1)+1:1;
  const direct=run?.phase==='choosing_relic'&&!run.offeredRelicIds.length&&!missionFor(run)&&!run.wonTask;
  const boss=gate===3&&!run?.balance71&&bossFor(run?.levelNumber);
  const trial=starting&&run.trialRelic;
  const starter=starting&&run.wildRewardAvailable&&starterOptions(run.levelNumber,run.mastered).length>0;
  const newRoyal=!challenge&&starting&&!starter&&!trial&&run.equippedRoyals.find(id=>
    !(progress.seenRoyalIds||[]).includes(id));
  const reveal=newRoyal?<Discovery id={newRoyal} royal key={newRoyal} sound={sound} onTake={()=>{sound.unlock();remember(newRoyal);setProgress(old=>({
    ...old,seenRoyalIds:[...(old.seenRoyalIds||[]),newRoyal]
  }));}}/>:null;
  const firstVisit=!scene&&!run&&!progress.clearedChapterIds.length&&view==='journey';
  const playFirst=()=>{
    sound.unlock();sound.play({type:'gateRumble',gate:1});
    remember('ignition');
    setEntering(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    setRun(startOpening(Date.now(),progress,decisionOpening));
  };
  const renderMap=()=> <main key="map" inert={returning}
    data-return={returning?(arrival==='replay'?'replay':complete?'dawn':run.levelNumber===1?'bakery':'route'):undefined}
    className={'forge trail'+(complete?' mastered':'')+(!access.codex?' minimal':'')} onPointerDown={sound.unlock}>
    <header className="trailHead">
      <strong data-oj-treasury><GoldAmount value={progress.lifetimeGold}/></strong>
      {preview?.showcase?<a className="leaveShowcase" href="./">PREVIEW · EXIT</a>:<h1>OVER<span>SWING</span></h1>}
      {(returning||lastWin)&&<RunDetails run={returning?run:lastWin} compact/>}
      <OverswingSoundControls sound={sound}/>
    </header>
    <OverswingCampaignMap arrival={arrival} sound={sound} progress={progress} selected={selectedLevel}
      bossLevel={bossLevel} onBoss={setBossLevel}
      onSelect={level=>{
        const chapter=Math.ceil(level/6);
        if(chapter!==Math.ceil(selectedLevel/6))show('chapter'+chapter,()=>setSelectedLevel(level));
        else setSelectedLevel(level);
      }} onStart={enterLevel}
      activeRun={run&&activeJourney?()=>setView('journey'):null}
      onExit={()=>askExit()} pausedLevel={run?.levelNumber} challenge={challenge?run.mode:null} wave={run?.wave}/>
    {access.codex&&<nav className="trailTools hallNav" aria-label="Camp"
      data-new={newTab} onClick={()=>highlight(null)}>
      {access.heroes&&<button data-tab="heroes" type="button" disabled={activeJourney} onClick={()=>setView('heroes')}>
        <Insignia kind="heroes"/>HEROES
      </button>}
      {access.daily&&<button className={freshTrial?"trialRenew":undefined} onAnimationEnd={()=>setFreshTrial(false)} data-tab="daily" type="button" disabled={activeJourney} onClick={()=>setView('trials')}>
        <Insignia kind="trials"/>TRIALS
      </button>}
      {access.codex&&<button data-tab="codex" type="button" onClick={()=>setView('codex')}>
        <Insignia kind="codex"/>CODEX
      </button>}
      {access.market&&<button data-tab="market" type="button" className="oj-market-button"
        onClick={()=>activeJourney?askExit('market'):setView('market')} aria-label="Open Market">
        <Insignia kind="market"/>MARKET
      </button>}
    </nav>}
  </main>;

  const screen=(()=>{
  if(scene)return null;
  if(passing && (run?.phase==='playing' || (!bankTransition && run?.encounter?.pairedOpening && run.phase==='choosing_relic')))return <GatePassage level={run.levelNumber}
    gate={run.encounterIndex+1} sound={sound} onFinish={()=>setPassing(false)}/>;
  if(['codex','heroes','trials'].includes(view))return <Hall sound={sound} temporary={preview?.temporary} view={view} profile={progress}
    frontier={frontier} locked={activeJourney} onChange={setProgress} onClose={()=>setView('map')} onStart={enterChallenge}
    onSelect={id=>{
      if(activeJourney)return;
      if(!progress.ownedHeroIds.includes(id)){
        showScene({id,after:()=>setView('heroes')});
      }else{hire(id);setView('map');}
    }}/>;
  if(view==='market')return <OverswingMarket progress={progress}
    disabled={activeJourney} pendingPurchase={pendingPurchase} onRoyal={purchaseRoyal} onWild={purchaseWild} onToggle={toggleRoyal}
    onBack={()=>setView('map')}/>;
  if(firstVisit)return null;
  if(run?.opening&&view==='journey'&&!(bankTransition&&run.phase==='choosing_relic')&&!(lossTransition&&run.phase==='retry_offer')&&
      ['choosing_relic','retry_offer'].includes(run.phase))
    return <GateResult run={run} sound={sound} onContinue={()=>{
      if(run.phase==='retry_offer')setRun(current=>stepJourney(current,{type:'REPLAY_GATE'}));
      else skip();
    }}/>;
  if(!run||view==='menu'||view==='map')return renderMap();
  if(run.phase==='playing'||(bankTransition&&
     ['choosing_relic','choosing_wild','won'].includes(run.phase)&&
     run.encounter?.engineState?.lastAction?.type==='bank')||
    (lossTransition&&run.phase==='retry_offer'&&
     potCrackForAction(run.encounter?.engineState?.lastAction)))
    return <div className="oj-shell oj-playing">
    <OverswingPlay covered={entering} key={run.encounterIndex} s={run.encounter.engineState} act={play} onWild={useWild}
      onMirror={index=>setRun(current=>stepJourney(current,{type:'MIRROR',index}))}
      onBurn={useBurn} purchasePending={!!pendingPurchase}
      abilityIntro={{frontier,seen:progress.seenScenes,remember}}
      journey={run} fullView={fullView} onBack={()=>askExit()}
      sound={sound}/>
  </div>;
  // The cinematic briefing is rendered in a body portal, never inside the
  // transformed FullscreenFit surface (which has zero flow-height here).
  if(trial)return <Discovery id={trial} sound={sound} onTake={()=>{
    sound.unlock();remember(trial);
    setRun(current=>stepJourney(current,{type:'EQUIP_TRIAL'}));
  }}/>;
  if(starter&&starterOptions(run.levelNumber,run.mastered).length===1){
    const id=starterOptions(run.levelNumber,run.mastered)[0];
    return <Cinematic id={id} sound={sound} label="Take ×1" done={()=>{remember(id);claimWild(id)}}/>;
  }
  if(starter)return <WildReward run={run} onPick={claimWild}/>;
  if(run.phase==='choosing_relic')return null;
  if(challenge&&['won','lost'].includes(run.phase))return <TrialResult run={run} profile={progress}
    onContinue={id=>enterChallenge(run.mode,id)} onMenu={()=>{setRun(null);setView('map');}}/>;
  if(run.phase==='won')return <Victory key={run.runId} run={run} sound={sound}
    pendingStory={pendingStory} returning={returning} onReturn={returnHome}/>;
  if(run.phase==='retry_offer')return <RetryOffer run={run} pendingPurchase={pendingPurchase} onRetry={buyRetry} onDecline={acceptDefeat}/>;
  if(['lost','abandoned'].includes(run.phase))return <Recap run={run}
    onReplay={()=>enterLevel(run.levelNumber)} onMenu={()=>setView('map')}/>;
  return null;
  })();
  return <>{debug&&<Studio debug={simulation?{mode:'1'}:debug} sound={sound} reset={reset} frontier={frontier} progress={progress} setProgress={setProgress}/>}
    {scene&&<Cinematic key={scene.id} id={scene.id} sound={sound} label={scene.label} profile={progress} hire={hire} done={finishScene}/>}
    {exitTo&&<ExitLevel run={run} market={exitTo==='market'} secured={canFinishGate(run)}
    onStay={()=>setExitTo(null)} onPause={view==='journey'?pause:null} onExit={leave}/>}
    {(trial||starter||newRoyal||(run?.opening&&view==='journey'&&['choosing_relic','retry_offer'].includes(run.phase)))&&
      <button type="button" className="storyExit" onClick={()=>askExit()}>‹ EXIT</button>}
    {saveFailure&&<div role="alert" className="oj-save-warning">Progress cannot be saved on this device. Check your browser storage settings.</div>}
    {(firstVisit||entering)&&<ForgeHome sound={sound} entering={entering}
      onPlay={playFirst} onEntered={()=>setEntering(false)}/>}
    {returning&&renderMap()}
    {screen}
    {returning&&<Homecoming dawn={arrival==='dawn'} replay={arrival==='replay'} boss={!!bosses[frontier]}
      onStamp={()=>setArrival('stamp')} onIgnite={()=>setArrival(frontier)} onFinish={finishReturn}/>}
    {reveal}<OverswingPurchaseFlight purchase={purchaseFlight}/>{!scene&&!trial&&!starter&&!newRoyal&&!run?.opening&&view==='journey'&&run?.phase==='choosing_relic'&&!bankTransition&&createPortal(
      <OverswingEnemyIntro
        level={run.levelNumber} gate={gate} mode={run.mode} wave={run.wave} prepared={!direct&&(!introVisible||briefingReady)}
        direct={direct&&<span className="directRules">{boss?<strong>{boss.name} · {encounterDescription(boss,goalFactor(comboLevel(run),2))}</strong>:run.relicIds.length>0&&<>{run.relicIds.length===1?LAST_FLAME_RELICS[run.relicIds[0]].title:run.relicIds.length+" RELICS"} EQUIPPED<br/></>}
          {run.balance71&&gate===3&&bosses[run.levelNumber]?bosses[run.levelNumber][1]:campaignRuleLabels(run.balance71?{rules:stageRules[run.levelNumber]}:campaignLevel(run.levelNumber),bossConfig(run,gate-1)).join(' · ')} · TARGET {run.balance71||comboLevel(run)?'✦ '+journeyGateGoal(run,gate-1):<GoldAmount value={journeyGateGoal(run,gate-1)}/>}</span>}
        onContinue={()=>{sound.unlock();if(direct){skip();return;}sound.setAtmosphere('menu');setBriefingReady(true);}}
        onBack={()=>askExit()}>
        {!direct&&<OverswingGateBriefing run={run} embedded ready={!introVisible||briefingReady}
          onMission={()=>setRun(current=>stepJourney(current,{type:'TOGGLE_MISSION'}))} pendingPurchase={pendingPurchase} onBuy={buy} onSkip={skip} onReroll={reroll}
          onBack={()=>askExit()}/>}
      </OverswingEnemyIntro>,document.body)}</>;
}
