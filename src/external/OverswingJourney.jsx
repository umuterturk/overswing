import {recoveryTier} from '../forge/deals.js';
import {GatePassage} from '../forge/Gates.jsx';
import Discovery from '../forge/Discovery.jsx';
import Victory from '../forge/Victory.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import {ForgeHome,GateResult} from '../forge/Forge.jsx';
import {gateGoal,startOpening,debugSession,starterOptions,exitJourney,canFinishGate} from './overswingJourney.js';
import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import OverswingPlay from './OverswingPlay.jsx';
import OverswingCampaignMap from './OverswingCampaignMap.jsx';
import OverswingMarket from './OverswingMarket.jsx';
import OverswingGateBriefing from './OverswingGateBriefing.jsx';
import OverswingEnemyIntro from './OverswingEnemy.jsx';

import ExitLevel from '../forge/ExitLevel.jsx';
import HellPendulum from './HellPendulum.jsx';
import {revealOffer} from './overswingReveal.js';
import useOverswingSound from './useOverswingSound.js';
import {trackForGate} from './overswingTracks.js';
import OverswingSoundControls from './OverswingSoundControls.jsx';
import {potCrackForAction} from './overswingFeedback.js';
import GoldAmount from './GoldCoin.jsx';
import OverswingPurchaseFlight from './OverswingPurchaseFlight.jsx';
import {purchaseFlightPoints} from './overswingPurchaseGeometry.js';
import {campaignNextLevel,campaignLevel,campaignRuleLabels} from './overswingCampaign.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from './overswingJourneyContent.js';
import {
  startJourney,stepJourney,isValidJourney,recordJourneyProgress,
  EMPTY_JOURNEY_PROGRESS,validJourneyProgress,journeyRunScore,recordJourneyGold,
  journeyGoldBalance,journeyRelicPrice,journeyEarnedGold,journeyRetryPrice,
  journeyCanRetry,RETRY_PRICE_RATES,restoreJourneyProgress,restoreJourneyRun,
  journeyWildBalance,buyRoyal,buyMarketWild,toggleRoyalEquipped,MARKET_WILD_PRICES,resetJourneyAtLevel
} from './overswingJourney.js';
import {ROYAL_PRICES} from './overswingRoyals.js';
import {WILD_RULES} from './overswingWilds.js';
import './overswingJourney.css';
import './overswingVisualFix.css';

const RUN_KEY='card-game-lab.overswing.journey.v1';
const PROFILE_KEY='card-game-lab.overswing.journey-profile.v1';
const fmt=n=>Number(n).toLocaleString('en-US');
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
function Relic({id,selected=false,used=false,onClick,price=0,affordable=true}){
  const r=LAST_FLAME_RELICS[id];
  if(!r)return null;
  const content=<><span className="oj-relic-symbol" aria-hidden="true">{r.symbol}</span>
    <span className="oj-relic-copy"><strong>{r.title}</strong>
      <small>{r.description}</small>{used&&<em>USED THIS GATE</em>}</span>
    {onClick&&<span className="oj-relic-pick">{affordable?'BUY':'NEED'}<strong><GoldAmount value={price}/></strong></span>}</>;
  return onClick?
    <button className={'oj-relic '+(selected?'oj-relic-selected':'')} type="button" onClick={onClick} disabled={!affordable} aria-label={'Buy '+r.title+' for '+fmt(price)+' Gold'}>{content}</button>:
    <div className={'oj-relic '+(used?'oj-relic-used':'')}>{content}</div>;
}
function Route({run,compact=false}){
  const current=run?.encounterIndex??0;
  return <div className={'oj-route '+(compact?'oj-route-compact':'')} aria-label="Three-gate journey">
    {LAST_FLAME.encounters.map((e,index)=><React.Fragment key={e.id}>
      {index>0&&<div className="oj-route-line" aria-hidden="true"/>}
      <div className={'oj-route-node '+(index===current?'oj-route-current':'')+(index<current?' oj-route-done':'')}>
        <span className="oj-route-icon">{e.symbol}</span>
        {!compact&&<><strong>{e.title}</strong><small><GoldAmount value={gateGoal(run?.levelNumber||1,index)}/>+</small></>}
      </div>
    </React.Fragment>)}
  </div>;
}
function Recap({run,onMenu,progress}){
  return <div className="oj-panel oj-recap">
    <div className="oj-rune">✕</div>
    <p className="oj-eyebrow">THE FLAME FADES</p>
    <h2>RUN ENDED</h2>
    <p>{run.phase==='abandoned'?'You left the furnace. Your collected knowledge remains.':
      'The gate demanded more fire than you could bank.'}</p>
    <div className="oj-recap-total"><small>RUN GOLD · AFTER PURCHASES</small><strong><GoldAmount value={journeyRunScore(run)} size="lg"/></strong></div>
    <p className="oj-gold-accounting">Cleared gates <GoldAmount value={journeyEarnedGold(run)}/> · Relics <GoldAmount value={run.goldSpent-run.retryGoldSpent-(run.revealGoldSpent||0)}/> · Deck reveal <GoldAmount value={run.revealGoldSpent||0}/> · Retries <GoldAmount value={run.retryGoldSpent}/></p>
    <p className="oj-gold-accounting">Gold balance: <GoldAmount value={journeyGoldBalance(run)}/></p>
    <div className="oj-recap-rows">{run.completedEncounters.map(row=>
      <div key={row.id}><span>{LAST_FLAME.encounters.find(e=>e.id===row.id)?.title}</span>
        <strong className={row.passed?'oj-passed':'oj-failed'}><GoldAmount value={row.finalScore}/> / <GoldAmount value={row.target}/></strong></div>)}</div>
    {(run.purchasedRelicIds||run.relicIds).length>0&&<><p className="oj-eyebrow">RELICS PURCHASED · EXPIRED AFTER EACH GATE</p>
      <div className="oj-owned-relics">{(run.purchasedRelicIds||run.relicIds).map((id,index)=>
        <Relic id={id} key={id+'-'+index}/>)}</div></>}
    <p className="oj-record">Your record · {progress.wins} {progress.wins===1?'victory':'victories'} · Best <GoldAmount value={Math.max(progress.bestRunScore,journeyRunScore(run))}/></p>
    <div className="oj-choices">
      <button className="oj-primary" onClick={onMenu}>RETRY · MAP</button>
    </div>
  </div>;
}
function RetryOffer({run,onRetry,onDecline,pendingPurchase=null}){
  const available=journeyCanRetry(run),remaining=RETRY_PRICE_RATES.length-run.retryCount;
  const last=run.completedEncounters.at(-1),price=journeyRetryPrice(run);
  const tier=recoveryTier(run.levelNumber,run.gateLosses?.[run.encounterIndex]);
  return <main className="oj-shell oj-reward"><div className="oj-panel oj-recap">
    <div className="oj-rune">✕</div>
    <p className="oj-eyebrow">LEVEL {run.levelNumber} · GATE {run.encounterIndex+1} OF 3</p>
    <h2>THE FLAME FADES</h2>
    <p>{LAST_FLAME.encounters[run.encounterIndex].title}: <GoldAmount value={last.finalScore}/> / <GoldAmount value={last.target}/></p>
    <p>{tier ? <>BALANCED HAND · {tier>1?'SAFER OPENING':'IDLE HINTS'}<br/></> :
      available?'Retry with the same deck. ':null}Gold from earlier gates is safe.</p>
    <div className="oj-shop-wallet">
      <span>AVAILABLE GOLD <strong data-oj-treasury><GoldAmount value={journeyGoldBalance(run)}/></strong></span>
      <span>RETRIES LEFT <strong>{remaining} / {RETRY_PRICE_RATES.length}</strong></span>
    </div>
    {remaining>0?<div className="oj-choices">
      <button className="oj-primary" type="button" onClick={e=>onRetry(e.currentTarget)} disabled={!available||!!pendingPurchase}>
        RETRY GATE · <GoldAmount value={price}/> ({Math.round(RETRY_PRICE_RATES[run.retryCount]*100)}%)
      </button>
      {!available&&<p className="oj-hint">Not enough Gold for another attempt.</p>}
    </div>:<p className="oj-hint">All three retries for this gate have been used.</p>}
    <button className="oj-secondary" type="button" onClick={onDecline} disabled={!!pendingPurchase}>ACCEPT DEFEAT</button>
  </div></main>;
}
export default function OverswingJourney({quickState,quickAct,quickRestart,fullView=false}){
  const [preview]=useState(()=>debugSession(globalThis.location?.search));
  const [exitTo,setExitTo]=useState(null);
  const [view,setView]=useState(preview?.view||'journey');
  const [saveFailure,setSaveFailure]=useState(false);
  const [introVisible,setIntroVisible]=useState(false);
  const [briefingReady,setBriefingReady]=useState(true);
  const [passing,setPassing]=useState(false);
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
  const sound=useOverswingSound();
  // The cinematic image remains mounted in exactly the same position while
  // PREPARE fades away and the gate rules/relic controls fade in below it.
  const [progress,setProgress]=useState(()=>preview?.progress??
    restoreJourneyProgress(readSaved(PROFILE_KEY),readSaved(RUN_KEY)));
  const [run,setRun]=useState(()=>preview?null:restoreJourneyRun(readSaved(RUN_KEY),progress));
  // Menu/briefing have their own longer horror loop, cinematic intro stays
  // slower, and gameplay restores the selected gate track with a smooth fade.
  useEffect(()=>{
    if(introVisible){sound.setAtmosphere('cinematic');return;}
    if(view==='quick'||(view==='journey'&&run?.phase==='playing')){
      sound.setAtmosphere(null);return;
    }
    sound.setAtmosphere('menu');
  },[view,introVisible,run?.phase]);

  const [selectedLevel,setSelectedLevel]=useState(()=>
    campaignNextLevel(progress.clearedChapterIds));
  useEffect(()=>setSelectedLevel(campaignNextLevel(progress.clearedChapterIds)),
    [progress.clearedChapterIds]);
  // Choose one original track for each gate (including restored runs).
  // Same run/level/gate -> same selection; the six-track shuffle bag avoids
  // adjacent repeats without touching any gameplay RNG.
  useEffect(()=>{
    if(run){
      sound.setTrack(trackForGate(run.runSeed,run.levelNumber,run.encounterIndex));
    }else{
      sound.setTrack(0);
    }
  },[run?.runSeed,run?.levelNumber,run?.encounterIndex]);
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
    if(run)setProgress(current=>recordJourneyGold(current,run));
  },[run]);
  useEffect(()=>{
    if(run&&['won','lost','abandoned'].includes(run.phase)){
      setProgress(current=>recordJourneyProgress(current,run));
    }
  },[run?.phase,run?.runId]);
  const begin=(level=selectedLevel)=>{
    const restarted=resetJourneyAtLevel(progress,run,level,Date.now());
    if(!restarted)return false;
    setProgress(restarted.progress);
    setRun(restarted.run);
    setBankTransition(false);
    setLossTransition(false);
    setView('journey');
    return true;
  };
  const enterLevel=level=>{
    if(level===1){
      sound.unlock();setRun(startOpening());setPassing(true);setView('journey');return;
    }
    if(!begin(level))return;
    sound.unlock();
    sound.setAtmosphere('cinematic');
    setBriefingReady(false);
    setIntroVisible(true);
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
    setRun(current=>current?stepJourney(current,{type:'PLAY',action}):current);
  };
  const useWild=(wildId,index)=>setRun(current=>current?
    stepJourney(current,{type:'USE_WILD',wildId,index}):current);
  const purchaseReveal=target=>{
    if(run?.phase!=='playing')return;
    const offer=revealOffer(run);
    if(!offer||journeyGoldBalance(run)<offer.price)return;
    launchPurchase(target,offer.price,'DECK REVEALED','reveal',
      ()=>setRun(current=>current?stepJourney(current,{type:'BUY_REVEAL'}):current));
  };
  const claimWild=wildId=>{
    sound.unlock();
    setRun(current=>current?stepJourney(current,{type:'CHOOSE_WILD',wildId}):current);
  };
  const buy=(relicId,target)=>{
    if(run?.phase!=='choosing_relic'||!run.offeredRelicIds.includes(relicId))return;
    const price=journeyRelicPrice(run);
    if(journeyGoldBalance(run)<price)return;
    launchPurchase(target,price,'RELIC SECURED','relic:'+relicId,
      ()=>{setPassing(true);setIntroVisible(false);setRun(current=>current?stepJourney(current,{type:'BUY_RELIC',relicId}):current);});
  };
  const skip=()=>{
    if(purchaseLock.current)return;
    setPassing(true);
    setIntroVisible(false);
    setRun(current=>current?stepJourney(current,{type:'SKIP_RELIC'}):current);
  };
  const buyRetry=target=>{
    if(!journeyCanRetry(run))return;
    launchPurchase(target,journeyRetryPrice(run),'GATE REPLAY','retry',
      ()=>setRun(current=>current?stepJourney(current,{type:'BUY_RETRY'}):current));
  };
  const acceptDefeat=()=>{
    if(purchaseLock.current)return;
    setRun(current=>current?stepJourney(current,{type:'ACCEPT_DEFEAT'}):current);
  };
  const purchaseRoyal=(id,target)=>{
    const price=ROYAL_PRICES[id];
    if(!price||progress.ownedRoyalIds.includes(id)||progress.lifetimeGold<price||activeJourney)return;
    launchPurchase(target,price,'ROYAL ACQUIRED','royal:'+id,
      ()=>setProgress(current=>buyRoyal(current,id)));
  };
  const toggleRoyal=id=>{if(!activeJourney)setProgress(current=>toggleRoyalEquipped(current,id));};
  const purchaseWild=(id,target)=>{
    const price=MARKET_WILD_PRICES[id];
    if(!price||progress.lifetimeGold<price||activeJourney)return;
    launchPurchase(target,price,'WILD +1','wild:'+id,
      ()=>setProgress(current=>buyMarketWild(current,id)));
  };
  const activeJourney=!!run&&!['won','lost','abandoned'].includes(run.phase);
  const frontier=campaignNextLevel(progress.clearedChapterIds);
  const askExit=(destination='map')=>{
    if(!purchaseLock.current)setExitTo(destination);
  };
  const leave=()=>{
    if(!exitTo||purchaseLock.current)return;
    setProgress(current=>exitJourney(current,run));
    setRun(null);setPassing(false);setIntroVisible(false);setBriefingReady(false);
    setBankTransition(false);setLossTransition(false);setView(exitTo);setExitTo(null);
  };
  const pause=()=>{setIntroVisible(false);setView('map');setExitTo(null);};
  const starting=view==='journey'&&run?.phase==='choosing_relic'&&run.shopForGate===0;
  const gate=run?(run.shopForGate??run.encounterIndex+1)+1:1;
  const direct=run?.phase==='choosing_relic'&&!run.offeredRelicIds.length;
  const trial=starting&&run.trialRelic;
  const starter=starting&&run.wildRewardAvailable&&starterOptions(run.levelNumber,run.mastered).length>0;
  const newRoyal=starting&&!starter&&!trial&&run.equippedRoyals.find(id=>
    !(progress.seenRoyalIds||[]).includes(id));
  const reveal=newRoyal?<Discovery id={newRoyal} royal sound={sound} onTake={()=>{sound.unlock();setProgress(old=>({
    ...old,seenRoyalIds:[...(old.seenRoyalIds||[]),newRoyal]
  }));}}/>:null;
  const screen=(()=>{
  if(passing&&run?.phase==='playing')return <GatePassage level={run.levelNumber}
    gate={run.encounterIndex+1} sound={sound} onFinish={()=>setPassing(false)}/>;
  if(view==='quick')return <div className="oj-shell oj-quick">
    <button type="button" className="oj-back" onClick={()=>setView('map')}>‹ LEVEL MAP</button>
    <OverswingPlay s={quickState} act={quickAct} restart={quickRestart}
      fullView={fullView} sound={sound}/>
  </div>;
  if(view==='market')return <OverswingMarket progress={progress}
    disabled={activeJourney} pendingPurchase={pendingPurchase} onRoyal={purchaseRoyal} onWild={purchaseWild} onToggle={toggleRoyal}
    onBack={()=>setView('map')}/>;
  if(!run&&!progress.clearedChapterIds.length&&view==='journey')
    return <ForgeHome sound={sound} onPlay={()=>{sound.unlock();setPassing(true);setRun(startOpening());}}/>;
  if(run?.opening&&view==='journey'&&!(bankTransition&&run.phase==='choosing_relic')&&!(lossTransition&&run.phase==='retry_offer')&&
      ['choosing_relic','retry_offer'].includes(run.phase))
    return <GateResult run={run} sound={sound} onContinue={()=>{
      if(run.phase==='retry_offer')setRun(current=>stepJourney(current,{type:'REPLAY_GATE'}));
      else skip();
    }}/>;
  if(!run||view==='menu'||view==='map')return <main className="forge trail" onPointerDown={sound.unlock}>
    <header className="trailHead">
      <strong data-oj-treasury><GoldAmount value={progress.lifetimeGold}/></strong>
      <h1>OVER<span>SWING</span></h1>
      <OverswingSoundControls sound={sound}/>
    </header>
    <OverswingCampaignMap progress={progress} selected={selectedLevel}
      onSelect={setSelectedLevel} onStart={()=>enterLevel(selectedLevel)}
      activeRun={run&&activeJourney?()=>setView('journey'):null}
      onExit={()=>askExit()} pausedLevel={run?.levelNumber}/>
    <nav className="trailTools">
      <button type="button" className="oj-market-button" disabled={frontier<6}
        onClick={()=>activeJourney?askExit('market'):setView('market')} aria-label="Open Market">
        <svg viewBox="0 0 30 28" aria-hidden="true"><path fill="#ffcc75" d="M2 5h26v4h2v4H0V9h2zM5 2h20v3H5zM2 15h4v8h8v-8h13v10h2v2H1v-2h1z"/><path fill="#be4814" d="M6 5h5v8H6zm12 0h5v8h-5z"/></svg>
        <span>MARKET<small>{frontier<6?'LEVEL 6':frontier<7?'ROYAL CARDS':'ROYALS & WILDS'}</small></span>
      </button>
      <button type="button" onClick={()=>{sound.unlock();quickRestart('tutorial');setView('quick');}}>
        <HellPendulum/><span>PRACTICE<small>TUTORIAL</small></span>
      </button>
    </nav>
  </main>;
  if(run.phase==='playing'||(bankTransition&&
     ['choosing_relic','choosing_wild','won'].includes(run.phase)&&
     run.encounter?.engineState?.lastAction?.type==='bank')||
    (lossTransition&&run.phase==='retry_offer'&&
     potCrackForAction(run.encounter?.engineState?.lastAction)))
    return <div className="oj-shell oj-playing">
    <OverswingPlay key={run.encounterIndex} s={run.encounter.engineState} act={play} onWild={useWild}
      onReveal={purchaseReveal} purchasePending={!!pendingPurchase}
      journey={run} fullView={fullView} onBack={()=>askExit()}
      sound={sound}/>
  </div>;
  // The cinematic briefing is rendered in a body portal, never inside the
  // transformed FullscreenFit surface (which has zero flow-height here).
  if(trial)return <Discovery id={trial} sound={sound} onTake={()=>{
    sound.unlock();
    setRun(current=>stepJourney(current,{type:'EQUIP_TRIAL'}));
  }}/>;
  if(starter)return <WildReward run={run} onPick={claimWild}/>;
  if(run.phase==='choosing_relic')return null;
  if(run.phase==='won')return <Victory run={run} sound={sound} onNew={enterLevel} onMenu={()=>setView('map')}/>;
  if(run.phase==='retry_offer')return <RetryOffer run={run} pendingPurchase={pendingPurchase} onRetry={buyRetry} onDecline={acceptDefeat}/>;
  if(['lost','abandoned'].includes(run.phase))return <main className="oj-shell">
    <Recap run={run} progress={progress} onMenu={()=>setView('map')}/>
  </main>;
  return null;
  })();
  return <>{exitTo&&<ExitLevel run={run} market={exitTo==='market'} secured={canFinishGate(run)}
    onStay={()=>setExitTo(null)} onPause={view==='journey'?pause:null} onExit={leave}/>}
    {(trial||starter||newRoyal||(run?.opening&&view==='journey'&&['choosing_relic','retry_offer'].includes(run.phase)))&&
      <button type="button" className="storyExit" onClick={()=>askExit()}>‹ EXIT</button>}
    {saveFailure&&<div role="alert" className="oj-save-warning">Progress cannot be saved on this device. Check your browser storage settings.</div>}{screen}{reveal}<OverswingPurchaseFlight purchase={purchaseFlight}/>{!trial&&!starter&&!newRoyal&&!run?.opening&&view==='journey'&&run?.phase==='choosing_relic'&&!bankTransition&&createPortal(
      <OverswingEnemyIntro
        level={run.levelNumber} gate={gate} prepared={!direct&&(!introVisible||briefingReady)}
        direct={direct&&<>{run.relicIds.length>0&&<>{LAST_FLAME_RELICS[run.relicIds[0]].title} EQUIPPED<br/></>}
          {campaignRuleLabels(campaignLevel(run.levelNumber)).join(' · ')} · TARGET <GoldAmount value={gateGoal(run.levelNumber,gate-1)}/></>}
        onContinue={()=>{sound.unlock();if(direct){skip();return;}sound.setAtmosphere('menu');setBriefingReady(true);}}
        onBack={()=>askExit()}>
        {!direct&&<OverswingGateBriefing run={run} embedded ready={!introVisible||briefingReady}
          pendingPurchase={pendingPurchase} onBuy={buy} onSkip={skip}
          onBack={()=>askExit()}/>}
      </OverswingEnemyIntro>,document.body)}</>;
}
