import {lightEffects} from '../forge/visualEffects.js';
import TacticApproval from './TacticApproval.jsx';
import {CardFace} from '../forge/CardFace.jsx';
import {moveLabel, sayDirection} from '../forge/direction.js';
import GameIcon from '../forge/GameIcon.jsx';
import {FlipSeal,BankSeal} from '../forge/Restrictions.jsx';
import {playCardBurn} from '../forge/CardBurn.jsx';
import {useCardBreak} from '../forge/CardBreak.jsx';
import {useAbilityArrival} from '../forge/useAbilityArrival.js';
import {Finger} from '../forge/Effects.jsx';
import {Score} from '../forge/Scoring.jsx';
import {ForgeBoard} from '../forge/Forge.jsx';
import {curseView,forecast,nearEdge} from './overswingCurses.js';
import React,{useState,useEffect,useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {bankCapacity} from './overswingRelics.js';
import {overswingPot,bankBreakCard,rank,suit,signed,label,applySwing,overswingActions,overswingQuote,overswingMultiplier} from './engines.js';
import {royalRank,mirrorAutoDirection} from './overswingRoyals.js';
import './overswing.css';
import './overswingVisualFix.css';
import {OVERSWING_TUTORIAL_STEPS,OVERSWING_TUTORIAL_INTRO} from './overswingTutorial.js';
import {journeyRules,journeyActions,journeySummonPrice,journeyGoldBalance} from './overswingJourney.js';
import {WILD_IDS,WILD_RULES} from './overswingWilds.js';
import {journeyCanMirror,unlockedWilds,canPreviewTactic,tacticOffer,journeyCanUseWild} from './overswingJourney.js';
import {swingImpactForAction} from './overswingImpact.js';
import DoomFire from './DoomFire.jsx';
import GoldAmount,{GoldCoin} from './GoldCoin.jsx';
import {BurnApproval, useBurnPresentation} from './Burn.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import {burnOffer,burnUsed} from './overswingJourney.js';
import {qualifyingBank} from './overswingCombos.js';
import {overswingTension} from './overswingTension.js';
import {pixelPendulumFrame,PENDULUM_FPS,PENDULUM_REGULAR_MS,PENDULUM_SNAP_MS} from './overswingPendulum.js';
import {cardFlightResult,flipFlightPoints,bankCoinBurst,bankBurstPoints,summonFlightResult,summonFlightPoints} from './overswingFlipFlight.js';
import OverswingSoundControls from './OverswingSoundControls.jsx';
import {multiplierFeedbackForAction,potCrackForAction} from './overswingFeedback.js';
import {MultiplierBurst,PotCrack} from './OverswingFeedback.jsx';

const name=id=>label(id);
const target={pot:'POT',discard:'DISCARD'};
const MAX_HAND_SLOTS=8;
function Card({id,onClick,caption,chosen=false,mini=false,potCard=false,handCard=false,flightHidden=false}){
  // Queen chooses her direction, so her suit and signed color are irrelevant.
  const isQueen=royalRank(id)==='Q';
  const cardName=isQueen?'Q':name(id);
  const cardValue=isQueen?'12 left or right':sayDirection(signed(id));
  return <button type="button" disabled={!onClick} onClick={onClick}
    data-pot-card={potCard?id:undefined}
    data-hand-card={handCard?id:undefined}
    className={'os8-card '+(isQueen?'os8-queen':suit(id)<2?'os8-red':'os8-black')+(royalRank(id)?' os8-royal':'')+(chosen?' os8-selected':'')+(mini?' os8-mini':'')+(flightHidden?' os8-pot-flight-hidden':'')}
    aria-label={cardName+' '+cardValue+(caption?' '+caption:'')}>
    <CardFace id={id} compact={mini}/>
    {!mini&&<small>{caption}</small>}
  </button>;
}
function Outcome({e}){
  if(!e)return <>Tap any hand card to <b>STEER</b>, or <b>FLIP</b> a random card.</>;
  if(e.type==='summon')return <><b>SUMMONED {name(e.card)}</b> · {e.remaining} Royals left.</>;
  if(e.type==='carry')return <><b>CARRIED {name(e.card)}</b> into the next hand.</>;
  if(e.type==='burn')return <><b>{name(e.card)} BURNED.</b> Pot and multipliers kept.{e.refilled.length?' Hand refilled.':''}</>;
  if(e.type==='wild')return <><b>WILD SHUFFLE!</b> Refreshed {e.replaced} ordinary hand cards.</>;
  if(e.type==='bank')return <><b>{e.plain!=null?'✦ +'+e.points:<GoldAmount value={e.points} prefix="+"/>} BANKED</b>{e.taxPaid>0?<> · TAX <GoldAmount value={e.taxPaid} prefix="−"/></>:''}{e.crownBonus?' · CROWN +'+e.crownBonus+'%':''} · Hand limit {e.oldCap} → {e.newCap}. {e.dropped!=null?name(e.dropped)+' discarded. ':''}{e.refilled?.length?'Hand refilled.':''}</>;
  if(e.snap&&e.shielded)return <><b>EMBER SHIELD!</b> SNAP contained: <b>{name(e.card)}</b>. Pot and ×{e.prevMultiplier} multiplier saved.</>;
  if(e.snap)return <><b>SNAP!</b> <b>{name(e.card)}</b>: {sayDirection(e.from)} to {sayDirection(e.to)}. {e.recoveredBase>0?'Recovered '+e.recoveredBase+' Pot points.':'Lost '+e.lostPayout.toLocaleString('en-US')+' potential points.'}{e.recoveredCard!=null?' Recovered '+name(e.recoveredCard)+'.':''}</>;
  if(e.zeroBreak)return <><b>ZERO BREAK!</b> {name(e.card)}: {sayDirection(e.from)} to zero. <b>{e.multiplier>1?'Kept ×'+e.multiplier+'.':'All multipliers reset to ×1.'}</b> Pot kept{e.refilled?.length?', hand refilled':''}.</>;
  return <><b>{e.polarityReversed?'POLARITY ':e.type==='flip'?'FLIP ':'STEER '}{name(e.card)}</b> · {sayDirection(e.from)} to {sayDirection(e.to)} · <b>{target[e.destination]}</b>{e.scouted!=null?<b> · NEXT FLIP: {name(e.scouted)}</b>:null}{e.swung?<b> · SWING +{e.gain}</b>:null}{e.swingPenalty?<b> · SWING −1</b>:null}{e.relicGain>0?<b> · BONUS +{e.relicGain}</b>:null}{e.resonanceGained>0?<b> · SUIT +{e.resonanceGained}</b>:null} · total ×{e.multiplier.toLocaleString('en-US')}{e.refilled?.length?' · '+e.refilled.length+' cards refilled':''}</>;
}

function FlameMeter({position,limit=10,action=null}){
  const [needle,setNeedle]=useState(position);
  const needleRef=useRef(position);
  const initial=useRef(true);
  useEffect(()=>{
    // Initial render and reduced-motion devices always show the resolved state.
    if(initial.current){initial.current=false;needleRef.current=position;return;}
    const prefersReducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const snapTo=action?.snap&&(action.type==='flip'||action.type==='steer')
      ?action.to:null;
    if(prefersReducedMotion||document.hidden||
       (needleRef.current===position&&snapTo===null)){
      needleRef.current=position;setNeedle(position);return;
    }
    const from=needleRef.current,duration=snapTo!==null?
      PENDULUM_SNAP_MS:Math.max(270,Math.min(610,
        PENDULUM_REGULAR_MS+Math.abs(position-from)*12));
    let started=null,last=-Infinity,frame=0;
    const animate=now=>{
      if(started===null)started=now;
      const progress=Math.min(1,(now-started)/duration);
      if(now-last>=1000/PENDULUM_FPS||progress===1){
        const next=pixelPendulumFrame(from,position,progress,limit,snapTo);
        needleRef.current=next;setNeedle(next);last=now;
      }
      if(progress<1)frame=window.requestAnimationFrame(animate);
    };
    frame=window.requestAnimationFrame(animate);
    return ()=>window.cancelAnimationFrame(frame);
  },[position,limit,action]);
  const t=Math.PI-(needle+limit)/(2*limit)*Math.PI;
  const x=200+147*Math.cos(t),y=184-147*Math.sin(t);
  const n=moveLabel(position);
  const pixels=Array.from({length:19},(_,i)=>{
    const fraction=(i+1)/20;
    return {x:Math.round((200+(x-200)*fraction)/6)*6,
      y:Math.round((184+(y-184)*fraction)/6)*6};
  });
  return <div className="os8-flame-meter">
    <svg viewBox="0 0 400 205" role="img" shapeRendering="crispEdges"
      aria-label={'Pendulum at '+sayDirection(position)+'. Limit '+limit+' on each side'}>
      <defs>
        <linearGradient id="os8-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#776c6a"/><stop offset=".48" stopColor="#322c36"/>
          <stop offset="1" stopColor="#e26b28"/>
        </linearGradient>
        <linearGradient id="os8-flame-side" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#101722"/><stop offset=".5" stopColor="#241b21"/>
          <stop offset="1" stopColor="#77200d"/>
        </linearGradient>
        <linearGradient id="os8-needle" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff7d1f"/><stop offset=".5" stopColor="#ffdf84"/><stop offset="1" stopColor="#ffb639"/>
        </linearGradient>
      </defs>
      <path d="M 22 184 A 178 178 0 0 1 378 184 Z" fill="url(#os8-flame-side)"/>
      <path d="M 28 184 A 172 172 0 0 1 372 184" fill="none" stroke="#16131c" strokeWidth="20"/>
      <path d="M 28 184 A 172 172 0 0 1 372 184" fill="none" stroke="url(#os8-rim)" strokeWidth="12" strokeDasharray="10 3"/>
      <path d="M 45 184 A 155 155 0 0 1 355 184" fill="none" stroke="#efb872" strokeWidth="2"/>
      <path d="M 200 26 V 184" stroke="#e7c8ad" strokeWidth="2" strokeDasharray="6 4" opacity=".7"/>
      {[-10,-8,-6,-4,-2,0,2,4,6,8,10].map(value=>{
        const theta=Math.PI-(value+10)/20*Math.PI;
        const r1=155,r2=value%5===0?135:143;
        return <line key={value} x1={200+r1*Math.cos(theta)} y1={184-r1*Math.sin(theta)}
          x2={200+r2*Math.cos(theta)} y2={184-r2*Math.sin(theta)}
          stroke={value>0?'#ff8b42':'#d3d2d7'} strokeWidth={value%5===0?3:1.5}/>;
      })}
      <text x="24" y="197" fill="#fff5df" fontSize="19" fontWeight="900">←{limit}</text>
      <text x="375" y="197" textAnchor="end" fill="#ffb36a" fontSize="19" fontWeight="900">{limit}→</text>
      <text x="200" y="22" textAnchor="middle" fill="#f5dfb1" fontSize="20" fontWeight="900">0</text>
      <g className="os8-pixel-pendulum" aria-hidden="true">
        {pixels.map((p,i)=><React.Fragment key={i}>
          <rect x={p.x-6} y={p.y-6} width="12" height="12" fill="#51220f"/>
          <rect x={p.x-3} y={p.y-4} width="7" height="8"
            fill={i%3===0?'#ffdb75':'#ff8630'}/>
        </React.Fragment>)}
        <rect x={Math.round(x/4)*4-11} y={Math.round(y/4)*4-11}
          width="22" height="22" fill="#ffba4b" stroke="#2e1520" strokeWidth="4"/>
        <rect x={Math.round(x/4)*4-4} y={Math.round(y/4)*4-4}
          width="8" height="8" fill="#fff0ab"/>
      </g>
      <rect x="182" y="166" width="36" height="36" fill="#18121a" stroke="#ff8b24" strokeWidth="6"/>
      <text x="200" y="190" textAnchor="middle" fill="#ffbe58" fontSize="20">♨</text>
      <rect x={Math.min(350,Math.max(8,x-23))} y={Math.max(29,y-43)} width="48" height="31" rx="2"
        fill="#2c1510" stroke="#ff8f34" strokeWidth="3"/>
      <text x={Math.min(350,Math.max(8,x-23))+24} y={Math.max(29,y-43)+22}
        textAnchor="middle" fill="#fff4df" fontSize="21" fontWeight="900">{n}</text>
    </svg>
  </div>;
}


// Twelve-column, low-resolution sprites. Each lit cell becomes a crisp 4px pixel.
const IMPACT_GLYPHS={
  zero:[
    '000011110000','000111111000','001110011100','011100001110',
    '011000000110','011000000110','011000000110','011000000110',
    '011100001110','001110011100','000111111000','000011110000'
  ],
  snap:[
    '110000000011','111000000111','011100001110','001110011100',
    '000111111000','000011110000','000011110000','000111111000',
    '001110011100','011100001110','111000000111','110000000011'
  ]
};
const IMPACT_RAYS=Array.from({length:12},(_,i)=>({
  '--ray':(i*30)+'deg','--travel':(45+(i%3)*16)+'px'
}));
function SwingImpact({impact}){
  if(!impact)return null;
  const snap=impact.kind==='snap';
  return createPortal(<div className={'os8-impact os8-impact-over-card os8-impact-'+impact.kind+' os8-impact-'+impact.side}
    style={impact.frame} aria-hidden="true">
    <div className="os8-impact-flash"/>
    <div className="os8-impact-shockwave"/>
    <div className="os8-impact-split"/>
    {!lightEffects()&&IMPACT_RAYS.map((vars,i)=><i className="os8-impact-spark" key={i} style={vars}/>)}
    <svg className="os8-impact-glyph" viewBox="0 0 48 48" shapeRendering="crispEdges"
      focusable="false" aria-hidden="true">
      {IMPACT_GLYPHS[impact.kind].flatMap((line,y)=>[...line].map((bit,x)=>
        bit==='1'?<rect key={y+'-'+x} x={x*4} y={y*4} width="4" height="4"
          fill={snap?(y%3===0?'#fff4c4':'#ff6d44'):(y%3===0?'#c9d0e0':'#8791b1')}/>:null
      ))}
    </svg>
    <div className="os8-impact-caption">
      <strong>{snap?'SNAP!':'ZERO BREAK'}</strong>
      <span>{snap?(impact.saved?'SAVED '+impact.saved+' POT':'POT LOST'):
        impact.multiplier>1?'KEPT ×'+impact.multiplier:'ALL MULTIPLIERS → ×1'}</span>
    </div>
  </div>,document.body);
}


// FLIP and STEER share the board card face, but STEER originates from the
// exact touched hand card. A non-crossing STEER flies to the discard tracker.

function FlipFlight({flight,onFinish}){
  if(!flight)return null;
  const isSnap=flight.destination==='snap',isDiscard=flight.destination==='discard';
  const isSteer=flight.kind==='steer';
  const isQueen=royalRank(flight.card)==='Q';
  const isRed=suit(flight.card)<2;

  const onEnd=event=>{
    if(event.target===event.currentTarget)onFinish(flight.serial);
  };
  return createPortal(
    <div className={'os8-flip-flight '+(isSnap?'os8-flip-flight-snap':isDiscard?'os8-flip-flight-discard':'os8-flip-flight-pot')+
      (flight.table?' os8-table-flight':'')+
      (isSteer?' os8-steer-flight':'')+
      (isQueen?' os8-flip-flight-queen':isRed?' os8-flip-flight-red':' os8-flip-flight-black')}
      key={flight.serial} style={flight.style} onAnimationEnd={onEnd}
      aria-hidden="true">
      <div className="os8-flip-face">
        <CardFace id={flight.card} reversed={flight.reversed}/>
      </div>
      {isSnap&&!flight.shielded&&<span className="os8-flip-face-break" aria-hidden="true">✕</span>}
    </div>,document.body);
}


// A Royal appears through a short gothic portal and travels from SUMMON to
// its real hand slot. This is presentation-only; the engine already owns it.
function SummonFlight({flight,onFinish}){
  if(!flight)return null;
  const isRed=suit(flight.card)<2;
  return createPortal(
    <div className={'os8-flip-flight os8-summon-flight '+
      (isRed?'os8-flip-flight-red':'os8-flip-flight-black')}
      style={flight.style} key={flight.serial} aria-hidden="true"
      onAnimationEnd={event=>{
        if(event.target===event.currentTarget)onFinish(flight.serial);
      }}>
      <div className="os8-flip-face os8-summon-face">
        <CardFace id={flight.card}/>
      </div>
    </div>,document.body);
}

function BankCoinBurst({burst,onFinish}){
  if(!burst)return null;
  const onEnd=event=>{
    if(event.target===event.currentTarget)onFinish(burst.serial);
  };
  return createPortal(<div className="os8-bank-burst" key={burst.serial}
    aria-hidden="true" onAnimationEnd={onEnd}>
    {Array.from({length:burst.count},(_,i)=>{
      const angle=(i/burst.count)*Math.PI*2;
      const radius=22+(i%5)*13;
      const fanX=Math.round(Math.cos(angle)*radius),fanY=Math.round(Math.abs(Math.sin(angle))*radius);
      const vars={...burst.style,
        '--fan-x':fanX+'px','--fan-y':fanY+'px',
        '--fan-x-quarter':Math.round(fanX*.24)+'px',
        '--bank-delay':((i%7)*33)+'ms'};
      return <span className="os8-bank-flying-coin" key={i} style={vars}>
        {burst.points ? <i className="bankSpark">✦</i> : <GoldCoin size="lg" shine={false}/>}
      </span>;
    })}
    <div className="os8-bank-burst-label" style={burst.style}>
      {burst.points ? <b>✦ +{burst.amount}</b> : <GoldAmount value={burst.amount} prefix="+" size="lg"/>}
      <span>BANKED!</span>
    </div>
  </div>,document.body);
}

const FACTOR_HELP={
  swing:{title:'SWING',text:'Cross zero to gain SWING. Any safe noncrossing FLIP or STEER loses 1 SWING tier (minimum ×1).'},
  flip:{title:'FLIP',text:'Consecutive noncrossing FLIPs build ×2, ×3, ×4… Crossing FLIPs grow JACKPOT instead. STEER ends the streak but preserves earned FLIP.'},
  jackpot:{title:'JACKPOT',text:'Every zero crossing made by FLIP adds one tier: ×2, ×3, ×4… A noncrossing FLIP does not reduce it. Exact zero resets all multipliers.'}
};
function Factor({id,label,value,onClick,expanded,winning=false}){
  return <button type="button" className={'os8-factor '+(value>1?'os8-active':'')+
    (expanded?' os8-factor-open':'')+(winning?' os8-factor-winning':'')}
      onClick={onClick} aria-expanded={expanded} aria-controls="os8-factor-help"
      aria-label={label+' multiplier '+value+'. Tap for help'}>
    <span>{label} <svg className="os8-info-icon" width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="currentColor"/><path fill="currentColor" d="M7 4h2v2H7zm0 3h2v5H7z"/></svg></span>
    <b>×{value.toLocaleString('en-US')}</b>
  </button>;
}
export default function OverswingPlay({s:currentState,restrictionPreview=false,covered=false,act,restart,onWild=null,onMirror=null,onBurn=null,purchasePending=false,abilityIntro=null,journey:currentRun=null,onBack=null,fullView=false,sound=null}){
  const handContainerRef=useRef(null);
  const [burnOpen,setBurnOpen]=useState(false);
  const {burnFrame,confirmBurn}=useBurnPresentation(currentRun,handContainerRef,onBurn,sound,setBurnOpen);
  const journey=burnFrame||currentRun;
  const s=burnFrame?.encounter.engineState||currentState;
  const [openFactor,setOpenFactor]=useState(null);
  const [polarityPick,setPolarityPick]=useState(false);
  const [helpOpen,setHelpOpen]=useState(false);
  const [idleHint,setIdleHint]=useState(false);
  const [queenPick,setQueenPick]=useState(null);
  const [impact,setImpact]=useState(null);
  const [flight,setFlight]=useState(null);
  const [summonFlight,setSummonFlight]=useState(null);
  const [coinBurst,setCoinBurst]=useState(null);
  const [multiplierBurst,setMultiplierBurst]=useState(null);
  const [potCrack,setPotCrack]=useState(null);
  const lastAudioAction=useRef(s.lastAction);
  const flipButtonRef=useRef(null),summonButtonRef=useRef(null),bankButtonRef=useRef(null);
  const potTargetRef=useRef(null),potSectionRef=useRef(null);
  const meterRef=useRef(null),goldTargetRef=useRef(null);
  const discardTargetRef=useRef(null);
  const penaltyBurn=useRef(null);
  useLayoutEffect(()=>()=>penaltyBurn.current?.(),[]);
  const breakCard=useCardBreak(handContainerRef,s.lastAction);
  const steerSourceRef=useRef(null);
  // Bank can shift Flip to the left when a draw reaches the goal. Launch
  // the card from the button the player touched, before that layout change.
  const flipSourceRef=useRef(null);
  const previousFlightAction=useRef(s.lastAction),flightSerial=useRef(0),summonSerial=useRef(0),bankSerial=useRef(0);
  // Enabling reduced motion cancels a running CSS animation without an
  // animationend event. Release the hand even when a flight is interrupted.
  useEffect(()=>{
    const media=window.matchMedia('(prefers-reduced-motion: reduce)');
    const stop=()=>{if(media.matches){setFlight(null);setSummonFlight(null);setCoinBurst(null);}};
    media.addEventListener('change',stop);
    return ()=>media.removeEventListener('change',stop);
  },[]);
  const previousFeedbackAction=useRef(s.lastAction),bonusSerial=useRef(0),crackSerial=useRef(0);

  const dispatch=command=>{sound?.unlock();act(command);};
  const saveSteerSource=(index,element)=>{
    if(!element||!Number.isInteger(d?.hand?.[index]))return;
    steerSourceRef.current={card:d.hand[index],rect:element.getBoundingClientRect()};
  };
  useEffect(()=>{
    if(s.lastAction===lastAudioAction.current)return;
    lastAudioAction.current=s.lastAction;
    const event=s.lastAction;
    if(event&&event.type!=='burn')sound?.play({...event,nearSnap:nearEdge(bounds,event.to)});
  },[s.lastAction]);
  useLayoutEffect(()=>{
    const action=s.lastAction;
    if(action===previousFlightAction.current)return;
    previousFlightAction.current=action;
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const summoned=summonFlightResult(action);
    if(summoned){
      setFlight(null);
      setCoinBurst(null);
      const source=summonButtonRef.current;
      const destination=handContainerRef.current?.querySelector(
        '[data-hand-card="'+summoned.card+'"]');
      if(source&&destination&&!reduced){
        const style=summonFlightPoints(
          source.getBoundingClientRect(),destination.getBoundingClientRect(),
          {width:window.innerWidth,height:window.innerHeight});
        setSummonFlight({...summoned,style,serial:++summonSerial.current});
      }else setSummonFlight(null);
      return;
    }
    setSummonFlight(null);
    const bank=bankCoinBurst(action);
    if(bank){
      setFlight(null);
      const source=bankButtonRef.current,target=goldTargetRef.current;
      if(source&&target&&!reduced){
        setCoinBurst({...bank, count:lightEffects()?0:bank.count, points:journey?.opening,
          style:bankBurstPoints(source.getBoundingClientRect(),target.getBoundingClientRect()),
          serial:++bankSerial.current});
      }else setCoinBurst(null);
      return;
    }
    const event=cardFlightResult(action);
    const flipSource=flipSourceRef.current;
    flipSourceRef.current=null;
    if(!event||reduced){setFlight(null);return;}
    const source=event.kind==='flip'?
      (flipSource ?? flipButtonRef.current?.getBoundingClientRect()):
      steerSourceRef.current?.card===event.card?steerSourceRef.current.rect:null;
    const destination=event.destination==='pot'?
      (potTargetRef.current?.querySelector('[data-pot-card="'+event.card+'"]')||
       potTargetRef.current):
      event.destination==='discard'?discardTargetRef.current:meterRef.current;
    if(!source||!destination){setFlight(null);return;}
    const style=flipFlightPoints(
      source,destination.getBoundingClientRect(),
      {width:window.innerWidth,height:window.innerHeight});
    // Older saves can still land full-size cards on the table.
    const table=journey?.opening && journey.encounterIndex===0 && event.kind==='flip' &&
      event.destination==='pot' && destination.hasAttribute('data-pot-card');
    if(table){
      const card=getComputedStyle(destination);
      style['--table-width']=card.width;
      style['--table-height']=card.height;
      style['--table-angle']=card.getPropertyValue('--angle')||'0deg';
    }else if(journey&&event.destination==='pot'&&potSectionRef.current&&flipButtonRef.current){
      // Keep the revealed face below the equation as the numbers roll.
      const tray=potSectionRef.current.getBoundingClientRect();
      const prompt=potSectionRef.current.querySelector('.prompt');
      const bottom=flipButtonRef.current.getBoundingClientRect().top;
      const promptTop=prompt?.getBoundingClientRect().top;
      const space=(journey.opening && promptTop>tray.top+tray.height/2 ? promptTop : bottom)-tray.top;
      style['--flip-center-y']=Math.round(tray.top+space/2-58)+'px';
      style['--face-scale']=Math.min(1,space/216);
    }
    if (journey?.encounter.guided && event.kind==='steer') {
      style['--hand-scale']=Math.min(source.width / 82, source.height / 116);
    }
    setFlight({...event,table,style,serial:++flightSerial.current});
  },[s.lastAction,s.dealIndex,s.seed]);
  useLayoutEffect(()=>{
    const action=s.lastAction;
    if(action===previousFeedbackAction.current)return;
    previousFeedbackAction.current=action;
    const bonus=multiplierFeedbackForAction(action);
    setMultiplierBurst(bonus?{...bonus,serial:++bonusSerial.current}:null);
    const loss=potCrackForAction(action);
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(!loss||lightEffects()||reduced){setPotCrack(null);return;}
    const area=(potSectionRef.current?.closest('.machine')?.querySelector('.math > span:first-child')
      ||potSectionRef.current)?.getBoundingClientRect();
    const centerX=area?Math.round(area.left+area.width/2):Math.round(window.innerWidth/2);
    const centerY=area?Math.round(area.top+area.height/2):Math.round(window.innerHeight*.62);
    setPotCrack({...loss,recoveredBase:action.recoveredBase,serial:++crackSerial.current,style:{
      '--crack-x':centerX+'px','--crack-y':centerY+'px'
    }});
  },[s.lastAction,s.dealIndex,s.seed]);
  // A new action object means a new event. Use an increasing key so successive
  // ZERO BREAKs or SNAPs always restart their CSS animations.
  useLayoutEffect(()=>{
    const event=swingImpactForAction(s.lastAction);
    if(!event){setImpact(null);return;}
    const rect=meterRef.current?.getBoundingClientRect();
    const frame=rect?{left:rect.left,top:rect.top,width:rect.width,height:rect.height}:
      {left:0,top:0,width:window.innerWidth,height:window.innerHeight*.28};
    setImpact(previous=>({...event,saved:s.lastAction.recoveredBase,multiplier:s.lastAction.multiplier,frame,serial:(previous?.serial||0)+1}));
  },[s.lastAction,s.seed,s.dealIndex]);
  useEffect(()=>setHelpOpen(false),[s.mode,s.dealIndex]);
  const tutorial=s.mode==='tutorial';
  const isJourney=!!journey;
  const tutorialStep=tutorial?OVERSWING_TUTORIAL_STEPS[s.tutorialStep]:null;
  const d=s.deal,legal=isJourney?journeyActions(journey):overswingActions(s),pot=overswingPot(d);
  const rules=isJourney?journeyRules(journey):{};
  // Visual-only overrides for the inert six-card preview. Never edit stageRules.
  if (restrictionPreview) Object.assign(rules,{snapLimit:8,maxFlips:18,bankTax:10,restrictionPreview});
  const limit=rules.snapLimit||10;
  const bounds=curseView(d,rules);
  const quote=overswingQuote(s,rules),payout=quote.gain,multiplier=overswingMultiplier(d);
  const gateTarget=isJourney?journey.encounter.effectiveTarget:3000;
  const goalMet=isJourney&&d.T>=gateTarget;
  const baseTension=overswingTension({deal:d,target:gateTarget,rules,payout,multiplier,shield:journey?.wildShieldArmed,
    gateLevel:isJourney?(journey.levelNumber-1)*3+journey.encounterIndex+1:1});
  const tension=goalMet||!quote.hits?.length?baseTension:
    Math.min(1,baseTension+Math.min(.16,.04*quote.hits.length)*(journey?.wildShieldArmed ? .25 : 1));
  useEffect(()=>sound?.setTension(tension,{goalMet}),[tension,goalMet]);
  const total=s.dealTotals.reduce((a,b)=>a+b,0)+(s.status==='over'?0:d.T);
  const canFlip=legal.some(a=>a.type==='flip'),canBank=legal.some(a=>a.type==='bank');
  const canSummon=legal.some(a=>a.type==='summon');
  const canCarry=legal.some(a=>a.type==='carry');
  const royalRemaining=(d.royalQueue||[]).length;
  const nextRoyal=royalRank(d.royalQueue?.[0]);
  const summonPrice=canSummon?journeySummonPrice(journey):0;
  const royalName={J:'JACK',Q:'QUEEN',K:'KING'}[nextRoyal];
  const summonHint=bounds.id==='hunger'?'BOSS LOCK':!royalRemaining?'NONE LEFT':
    journey?.balance71&&journeySummonPrice(journey)>journeyGoldBalance(journey)?'NEED '+journeySummonPrice(journey)+'G':d.hand.length>=d.handCap?'PLAY HAND CARD':'PLAY OR FLIP';
  const guideScout=nextRoyal==='J'&&isJourney&&journey.levelNumber===7&&journey.encounterIndex===0&&
    canSummon&&!d.summonedRoyals?.length;
  const shieldActive=!!journey?.wildShieldArmed;
  const wilds=isJourney?(['daily','endless'].includes(journey.mode)?WILD_IDS:unlockedWilds(journey.levelNumber)):[];

  const nextCap=bankCapacity(d,rules);
  // Only enabled gameplay actions pulse after five seconds without input.
  // Reset on any interaction or game move; never count time spent offscreen
  // or with a help/choice dialog open. No recurring timers while inactive.
  useEffect(()=>{
    let timeout=null;
    const active=s.status==='playing'&&legal.length>0&&!burnOpen&&
      !polarityPick&&queenPick===null&&!helpOpen;
    const arm=()=>{
      if(timeout!==null){window.clearTimeout(timeout);timeout=null;}
      if(active&&!document.hidden)
        timeout=window.setTimeout(()=>{timeout=null;setIdleHint(true);},5000);
    };
    const reset=()=>{setIdleHint(false);arm();};
    window.addEventListener('pointerdown',reset,{passive:true});
    window.addEventListener('touchstart',reset,{passive:true});
    window.addEventListener('keydown',reset);
    window.addEventListener('focus',reset);
    document.addEventListener('visibilitychange',reset);
    reset();
    return ()=>{
      if(timeout!==null)window.clearTimeout(timeout);
      window.removeEventListener('pointerdown',reset);
      window.removeEventListener('touchstart',reset);
      window.removeEventListener('keydown',reset);
      window.removeEventListener('focus',reset);
      document.removeEventListener('visibilitychange',reset);
    };
  },[s.lastAction,s.dealIndex,s.seed,s.status,s.tutorialStep,s.tutorialIntroDone,
    journey?.encounterIndex,journey?.retryCount,burnOpen,polarityPick,
    queenPick,helpOpen,legal.length]);
  useEffect(()=>{setQueenPick(null);},[s.dealIndex,d.bankCount,s.status]);
  useEffect(()=>{setBurnOpen(false);setPolarityPick(false);},
    [journey?.encounterIndex,journey?.retryCount,s.dealIndex]);
  const triggerWild=(wildId,index,target)=>{
    const mirror=wildId==='mirror_shard';
    if(mirror?!journeyCanMirror(journey):!journeyCanUseWild(journey,wildId))return;
    if(mirror||wildId==='polarity'){
      const card=d.hand[index];
      saveSteerSource(index,handContainerRef.current?.querySelector('[data-hand-card="'+card+'"]'));
    }
    sound?.unlock();
    if(mirror)onMirror?.(index);
    else onWild?.(wildId,index,target);
    if(mirror)setPolarityPick(false);
  };
  const doSteer=(index,element)=>{
    if(royalRank(d.hand[index])==='Q'){
      saveSteerSource(index,element);
      const safeDirections=legal.filter(a=>a.type==='steer'&&
        a.index===index&&!forecast(bounds,d.S,a.direction*12).snap);
      if(safeDirections.length===1){
        dispatch({type:'steer',index,direction:safeDirections[0].direction});
      }else if(safeDirections.length===0){
        // Never open a choice dialog when both outcomes are SNAP.
        // Choose the least overshooting direction, tie-breaking by suit.
        dispatch({type:'steer',index,direction:mirrorAutoDirection(d.S,limit,d.hand[index],bounds)});
      }else setQueenPick(index);
    }else if(legal.some(a=>a.type==='steer'&&a.index===index)){
      saveSteerSource(index,element);
      dispatch({type:'steer',index});
    }
  };
  const bank=()=>{
    if(!canBank)return;
    const id=bankBreakCard(s,rules);
    if(id!=null&&journey?.mode==='campaign'&&!journey.opening){
      penaltyBurn.current?.();
      penaltyBurn.current=playCardBurn(handContainerRef.current?.querySelector('[data-hand-card="'+id+'"]'),()=>{},510);
    }else if(id!=null)breakCard(id);
    dispatch({type:'bank'});
  };
  const playQueen=direction=>{
    if(queenPick!=null&&legal.some(a=>a.type==='steer'&&a.index===queenPick&&a.direction===direction))
      dispatch({type:'steer',index:queenPick,direction});
    setQueenPick(null);
  };
  const guidedActionFirst=tutorial&&s.tutorialIntroDone&&(tutorialStep?.type==='flip'||tutorialStep?.type==='bank');
  const scoutedFlip=canFlip?d.scoutNext:null;
  const flipsLeft=rules.maxFlips==null?null:Math.max(0,rules.maxFlips-d.flips);
  useEffect(()=>{
    if(journey?.wildUsedIds.includes(polarityPick))setPolarityPick(false);
  },[journey?.wildUsedIds,polarityPick]);
  const secondFlip=scoutedFlip!=null&&flipsLeft!==1?d.scoutSecond:null;
  const flipLabel=['Flip',scoutedFlip!=null?name(scoutedFlip)+', '+sayDirection(signed(scoutedFlip)):null,
    secondFlip!=null?'then '+name(secondFlip)+', '+sayDirection(signed(secondFlip)):null,
    flipsLeft!=null?flipsLeft+' remaining':null].filter(Boolean).join(', ');
  const deckRemaining=Math.max(0,d.deck.length-d.pos);
  const burnQuote=burnOffer(journey);
  const burnState=burnUsed(journey)?'USED':!deckRemaining?'EMPTY':'LOCKED';
  const lastMove=burnQuote?.affordable&&d.hand.length===1?forecast(bounds,d.S,signed(d.hand[0])):null;
  const suggestBurn=lastMove&&d.pot.length>0&&!(canBank&&d.T+payout>=gateTarget)&&
    (lastMove.snap?!shieldActive:multiplier>1&&((lastMove.S===0&&d.S!==0)||lastMove.resetsFour));
  const busy=!!(covered||burnFrame||burnOpen||polarityPick||queenPick!==null||helpOpen||sound?.settingsOpen||purchasePending);
  // Give the restriction a clear first beat before the first Summon or helper lands.
  const [introducing,setIntroducing]=useState(()=>journey?.mode==='campaign'&&!journey.opening&&
    journey.encounterIndex===0&&!journey.gateLosses?.[0]&&!s.lastAction&&
    (d.startingCapacity<8||rules.snapLimit<10||rules.maxFlips!=null||rules.bankTax>0)&&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    if(covered||!introducing)return;
    const timer=setTimeout(()=>setIntroducing(false),s.lastAction?0:1410);
    return ()=>clearTimeout(timer);
  },[introducing,covered,s.lastAction]);
  const ability=useAbilityArrival(journey,abilityIntro,sound,suggestBurn,introducing||busy||!!flight||!!summonFlight);
  const teachSnap=journey?.mode==='campaign'&&!journey.opening&&journey.phase==='playing'&&
    !goalMet&&abilityIntro&&!abilityIntro.seen?.includes('lesson:snap');
  const showSummon=isJourney&&journey.equippedRoyals?.length>0&&ability.showSummon;
  const scoutCue=guideScout&&!ability.summonArriving;
  const actionButtons=<div className="os8-controls">
    <div className={'os8-actions os8-actions-primary'+(showSummon?' os8-actions-summon':'')}>
      <button type="button" ref={flipButtonRef} disabled={!canFlip}
        data-low={flipsLeft!=null&&flipsLeft<=3||undefined}
        aria-label={flipLabel+(bounds.id==='bell'?', '+bounds.flipsUntilBell+' until Flip and Jackpot reset':'')}
        className={'os8-flip '+(tutorial&&canFlip?'os8-guide-action':'')}
        onClick={()=>dispatch({type:'flip'})}>
        {scoutedFlip!=null?
          <span className={'os8-next-flip-card '+(suit(scoutedFlip)<2?'os8-next-red':'os8-next-black')}>
            <strong>{name(scoutedFlip)}</strong><span>{moveLabel(signed(scoutedFlip))}</span>
          </span>:<b>FLIP</b>}
        {scoutedFlip==null&&<span className="flipPlate" aria-hidden="true"><i/></span>}
        {secondFlip!=null&&<span className={'second-scout '+(suit(secondFlip)<2?'os8-next-red':'os8-next-black')}>
          <strong>{name(secondFlip)}</strong><span>{moveLabel(signed(secondFlip))}</span>
        </span>}
        {isJourney&&scoutedFlip==null&&<FlipSeal bell={bounds.flipsUntilBell}/>}
        {flipsLeft!=null?
          <span className="flipCount">{flipsLeft}{scoutedFlip!=null&&<small>LEFT</small>}</span>:
          bounds.id==='bell' && scoutedFlip==null?<small>{bounds.flipsUntilBell===1?'BELL NOW':'BELL IN '+bounds.flipsUntilBell}</small>:
          scoutedFlip==null&&<small>RANDOM CARD</small>}
      </button>
      {showSummon&&<button type="button" ref={summonButtonRef} className="os8-summon" data-guide={scoutCue||undefined}
        data-arriving={ability.summonArriving||undefined} disabled={!canSummon||ability.summonArriving}
        aria-label={canSummon?'Summon '+royalName+', '+(summonPrice?summonPrice+(journey.balance71?' Gold':' Gold on victory'):'free')+', '+royalRemaining+' left':undefined}
        title={canSummon?royalRemaining+' left · '+(summonPrice?summonPrice+(journey.balance71?' Gold':' Gold on victory'):'Free'):summonHint}
        onClick={()=>dispatch({type:'summon'})}>
        <span className="os8-action-icon" aria-hidden="true"><GameIcon kind="herald"/></span>
        <b>SUMMON</b>
        {rules.comboLevel>0&&royalRemaining>0&&<span className="royalOrder" aria-hidden="true">
          {d.royalQueue.map((id,i)=>{
            const known=journey.knownRoyals?.[d.summonedRoyals.length+i];
            return <i key={id}>{!i?nextRoyal:known||'·'}</i>;
          })}
        </span>}
        {scoutCue&&<Finger/>}
        <small>{canSummon?<>{royalName} · {summonPrice?<GoldAmount value={summonPrice}/>:'FREE'}</>:summonHint}</small>
      </button>}
      <button type="button" ref={bankButtonRef} disabled={!canBank}
        data-charged={canBank&&!!quote.hits?.length||undefined}
        aria-label={rules.balance71?'Bank +'+payout+' points'+(rules.bankTax?', '+rules.bankTax+' percent tax':'')+
          (bounds.remaining!=null?', '+bounds.remaining+' moves left':'')+
          (canBank&&nextCap<d.handCap?', loses one hand slot'+(bankBreakCard(s,rules)!=null?' and discards one card':''):''):rules.comboLevel?'Bank +'+payout+' points, '+(quote.plain??0)+' Gold before fees'+
          (canBank&&rules.wardenGuard?', slot saved':canBank&&nextCap<d.handCap?(bankBreakCard(s,rules)!=null?', breaks one card':', loses one hand slot'):''):undefined}
        className={'os8-bank '+(tutorial&&canBank?'os8-guide-action':'')} onClick={bank}>
        {isJourney&&<BankSeal tax={rules.bankTax} remaining={bounds.remaining}/>}
        <span className="os8-action-icon" aria-hidden="true"><GameIcon kind="gold"/></span><b>BANK{isJourney&&canBank&&multiplier>1&&
          journey.mode==='campaign'&&d.T+payout<journey.encounter.effectiveTarget&&
          (journey.levelNumber<=5||d.bankCount>=2)&&
          <span className="bankReset" aria-label=" resets multiplier to one"> <i className="coachArrow" aria-hidden="true"/> ×1</span>}</b>
        <small>{rules.balance71||rules.comboLevel?<span className="scoreQuote">✦ +{payout.toLocaleString('en-US')}</span>:<GoldAmount value={payout} prefix="+"/>}</small>
        {!rules.balance71&&rules.comboLevel>=12&&<span className="bankSeals" aria-hidden="true">
          {[0,1,2].map(i=><i key={i} data-filled={i<(d.solids||0)%3||undefined}
            data-next={i===(d.solids||0)%3&&quote.plain>=qualifyingBank||undefined}/>)}
        </span>}
        {isJourney&&canBank&&nextCap<d.handCap&&<em>{bankBreakCard(s,rules)!=null?'−1 CARD & SLOT':'−1 SLOT'}</em>}
        {isJourney&&canBank&&rules.wardenGuard&&<em className="wardenReady">SLOT SAFE</em>}
      </button>
    </div>
    {isJourney&&<div className="os8-abilities os8-abilities-journey" role="group" aria-label="Helpers">
      {wilds.map(id=>ability.visible(id)&&<button type="button" key={id}
        data-arriving={ability.arriving(id)||undefined}
        className={'os8-ability os8-wild-action os8-ability-'+id}
        data-armed={id==='shield'&&shieldActive||undefined}
        title={WILD_RULES[id].description}
        aria-label={id==='shield'&&shieldActive?'Ember Shield active until the next SNAP':WILD_RULES[id].name+(journey.wildUsedIds.includes(id)?', used':', '+tacticOffer(journey,id).price+' Gold')}
        disabled={purchasePending||ability.arriving(id)||!canPreviewTactic(journey,id)}
        onClick={()=>{ability.dismiss(id);setPolarityPick(id);}}>
        {ability.cue===id&&<Finger/>}
        <AbilityIcon kind={id}/>
        <span>{id==='shuffle'?'SHUFFLE':id==='polarity'?'POLARITY':'SHIELD'}</span>
        <b>{id==='shield'&&shieldActive?'ACTIVE':journey.wildUsedIds.includes(id)?'USED':<GoldAmount value={tacticOffer(journey,id).price}/>}</b>
      </button>)}
      {ability.visible('burn')&&<button type="button" key="burn"
        data-arriving={ability.arriving('burn')||undefined} className="os8-ability os8-ability-burn"
        onClick={()=>{ability.dismiss('burn');setBurnOpen(true);}}
        aria-label={'Burn a card, '+(burnQuote?burnQuote.price+' Gold':burnState)}
        disabled={!!burnFrame||purchasePending||ability.arriving('burn')||!burnQuote}>
        <AbilityIcon kind="burn"/>
        {ability.cue==='burn'&&<Finger/>}
        <span>BURN</span>
        <b>{burnQuote?<GoldAmount value={burnQuote.price}/>:burnState}</b>
      </button>}
    </div>}
  </div>;
  const multiplierDetails=<>
    <div className="os8-factors" aria-label="Multiplier details; tap for an explanation">
      <Factor id="swing" label="SWING" value={d.W+1}
        winning={multiplierBurst?.kind==='swing'}
        onClick={()=>setOpenFactor(openFactor==='swing'?null:'swing')} expanded={openFactor==='swing'}/>
      <Factor id="flip" label="FLIP" value={d.flipFactor}
        winning={multiplierBurst?.kind==='flip'}
        onClick={()=>setOpenFactor(openFactor==='flip'?null:'flip')} expanded={openFactor==='flip'}/>
      <Factor id="jackpot" label="JACKPOT" value={d.jackpotFactor}
        winning={multiplierBurst?.kind==='jackpot'}
        onClick={()=>setOpenFactor(openFactor==='jackpot'?null:'jackpot')} expanded={openFactor==='jackpot'}/>
      {multiplierBurst&&<MultiplierBurst key={multiplierBurst.serial} feedback={multiplierBurst}/>}
    </div>
    {openFactor&&FACTOR_HELP[openFactor]&&<div id="os8-factor-help" className="os8-factor-tooltip" role="region" aria-label={FACTOR_HELP[openFactor].title+' explanation'}>
      <div className="os8-tooltip-header"><strong >How {FACTOR_HELP[openFactor].title} works</strong><button type="button" aria-label="Close explanation" onClick={()=>setOpenFactor(null)}>×</button></div>
      <p>{FACTOR_HELP[openFactor].text}</p>
    </div>}
    {/* Keep action feedback for screen readers, but never let it push the board. */}
    <span className="os8-flip-a11y" role="status" aria-live="polite">
      <Outcome e={s.lastAction}/>
    </span>
  </>;

  if(fullView&&helpOpen)return <section className="os8 os8-full os8-help-screen" aria-label="How to play Overswing">
    <div className="os8-help-heading"><h2>HOW TO PLAY</h2>
      <button type="button" onClick={()=>setHelpOpen(false)}>CLOSE ×</button></div>
    <div className="rulebook">
      {rules.balance71?<p>BANK points to reach the goal. Your multiplier caps at ×12. Each gate pays fixed gold once. Replays return up to 25% toward gold spent on this level.</p>:rules.comboLevel?<p>BANK to fill the ✦ goal. The coin amount is your Gold before summon fees. Relics and Royals can multiply points. Finish the gate to collect your Gold.</p>:
        <p>Bank enough Gold to clear each gate. After reaching the goal, finish the gate or stay to earn more.</p>}
      <details open>
        <summary>FLIP · STEER · BANK</summary>
        <p><b>FLIP</b> draws from the deck into your Pot.</p>
        <p><b>STEER</b> plays a hand card. It joins your Pot if it starts the Pot, crosses zero or lands on zero.</p>
        <p><b>BANK</b> secures your payout, empties the Pot and resets the multiplier to ×1. Cross zero again with a safe hand card to build a larger payout before banking. It usually costs a hand slot. If your hand no longer fits, a random card breaks.</p>
      </details>
      <details>
        <summary>THE PENDULUM</summary>
        <p>Black cards move left. Red cards move right. The limits are {-bounds.left} left and {bounds.right} right. Go past a limit and the pendulum snaps, costing you your Pot.</p>
        <p>From 4 on the right, a black 6 crosses zero and lands at 2 on the left. A black 4 lands on zero and normally resets all multipliers. You keep the Pot.</p>
      </details>
      <details>
        <summary>MULTIPLIERS</summary>
        <p>Multiply your Pot by all three factors. Crossing zero grows <b>SWING</b>. Starting farther from zero can earn more tiers.</p>
        <p>A crossing FLIP also raises <b>JACKPOT</b>. Chain safe noncrossing flips to raise your <b>FLIP</b> factor. Missing a crossing normally costs a SWING tier.</p>
        <p>Match the top Pot card’s suit with a STEER deposit for {journey?.relicIds.includes('crimson_resonance')?'+4 Pot (up to +12)':'+2 Pot (up to +6)'}.</p>
      </details>
      <details>
        <summary>HEROES &amp; BOSSES</summary>
        <p>Tap the hero or boss above the pendulum to check their powers. Your first retry at each campaign gate is free. Later retries cost 250 gold.</p>
      </details>
      {journey?.levelNumber>=3&&<details>
        <summary>RELICS</summary>
        <p>Relics last one run. Level 3 is free. Check the gold price before equipping. Spend Gold to reroll up to twice per gate. Tap a relic above the pendulum to check its effect {journey.relicIds.includes('mirror_shard')?'or use Mirror Shard.':'.'}</p>
        {journey.levelNumber>=9&&<p>Collect all three pieces of a set in one run to earn its seal in the Codex.</p>}
      </details>}
      {showSummon&&<details>
        <summary>SUMMON ROYALS</summary>
        <p>Play a hand card, then <b>SUMMON</b> a Royal into its slot. Campaign summons cost 90 gold for Jack, 210 for Queen and 420 for King.</p>
        <p><b>Jack</b> reveals the next FLIP if you play him safely. {journey.equippedRoyals.includes('Q')&&<> <b>Queen</b> moves 12 in either direction.</>}{journey.equippedRoyals.includes('K')&&<> Hold the <b>King</b> for a BANK bonus that shrinks each move.</>}</p>
      </details>}
      {wilds.length>0&&<details><summary>WILD CARDS</summary>
        {wilds.map(id=><p key={id}><b>{WILD_RULES[id].name}</b> {WILD_RULES[id].description}</p>)}
        <p>Each use costs gold. Without a charge, the price includes buying one.</p>
        <p>{journey.balance71?'Each tactic can be used once per attempt.':wilds.length===1?'Once per gate.':'Use up to two different cards per gate.'}</p></details>}
      {isJourney&&!journey.opening&&<details><summary>BURN</summary>
        <p>Remove one ordinary card without moving the pendulum. Keep your pot and multipliers. Only burning your last ordinary card triggers a refill from the deck.</p>
        <p>Once per gate, including retries. Each Burn in a level costs 50 more gold, starting at 50. You need at least one card left in the deck.</p>
      </details>}
    </div>
    <button type="button" className="os8-help-return" onClick={()=>setHelpOpen(false)}>BACK TO GAME</button>
  </section>;
  const effects=<>
    {flight&&<FlipFlight flight={flight} onFinish={serial=>
      setFlight(current=>current?.serial===serial?null:current)}/>}
    {summonFlight&&<SummonFlight flight={summonFlight} onFinish={serial=>
      setSummonFlight(current=>current?.serial===serial?null:current)}/>}
    {coinBurst&&<BankCoinBurst burst={coinBurst} onFinish={serial=>
      setCoinBurst(current=>current?.serial===serial?null:current)}/>}
    {potCrack&&<PotCrack key={potCrack.serial} crack={potCrack} onFinish={serial=>
      setPotCrack(current=>current?.serial===serial?null:current)}/>}
    {burnOpen&&burnQuote&&<BurnApproval run={journey} offer={burnQuote}
      payout={canBank?payout:null} multiplier={multiplier} onConfirm={confirmBurn}
      onClose={()=>setBurnOpen(false)}/>}
    {polarityPick&&isJourney&&<TacticApproval id={polarityPick} run={journey} bounds={bounds}
      pending={purchasePending} onConfirm={triggerWild} onClose={()=>setPolarityPick(false)}/>}
    {queenPick!==null&&<div className="os8-queen-overlay" role="presentation">
      <div className="os8-queen-modal" role="dialog" aria-modal="true" aria-label="Choose Queen direction">
        <h3>Q · THE MIRROR</h3><p>Choose the pendulum direction. A safe crossing adds 12 Pot points.</p>
        <div className="os8-queen-choices">
          <button type="button" onClick={()=>playQueen(-1)}>← 12 left <small>{d.S-12<bounds.left?'SNAP':'SAFE'}</small></button>
          <button type="button" onClick={()=>playQueen(1)}>12 right → <small>{d.S+12>bounds.right?'SNAP':'SAFE'}</small></button>
        </div>
        <button type="button" className="os8-queen-cancel" onClick={()=>setQueenPick(null)}>CANCEL</button>
      </div>
    </div>}
  </>;
  if(isJourney)return <>
    <ForgeBoard
    burning={!!burnFrame} covered={covered} abilityLesson={ability.lesson} welcomeHero={ability.welcomeHero&&!introducing}
    onSnapLearned={teachSnap ? ()=>abilityIntro.remember('lesson:snap') : null}
    lessonPending={introducing || busy || ability.pending}
    campaignControls={journey.opening?null:actionButtons}
    impact={impact&&<SwingImpact key={impact.serial} impact={impact}/>}
    mirror={()=>setPolarityPick('mirror_shard')} help={()=>setHelpOpen(true)} rules={rules} carry={index=>dispatch({type:'carry',index})}
    summoning={summonFlight?.card} run={journey} sound={sound} onBack={onBack}
    refs={{steer:steerSourceRef,gold:goldTargetRef,meter:meterRef,pot:potSectionRef,cards:potTargetRef,
      discard:discardTargetRef,hand:handContainerRef,flip:flipButtonRef,bank:bankButtonRef}}
    canFlip={canFlip} canBank={canBank} flip={event=>{
      flipSourceRef.current=event.currentTarget.getBoundingClientRect();
      dispatch({type:'flip'});
    }}
    bank={bank} steer={doSteer} finishGate={()=>dispatch({type:'finishGate'})}
    quote={quote} pot={pot} multiplier={multiplier} payout={payout} flight={flight} legal={legal} idle={idleHint}>
    <span className="os8-flip-a11y" role="status">{(s.lastAction || !journey.opening) && <Outcome e={s.lastAction}/>}</span>
  </ForgeBoard>
    {effects}
  </>;

  return <div className={'os8'+(fullView?' os8-full':'')+(idleHint?' os8-idle':'')}>
    <header className="os8-head">
      <div className="os8-brand"><span>{tutorial?'GUIDED TRAINING':isJourney?'THE LAST FLAME':'V13 · ARCADE MODE'}</span><h2>OVER<span>SWING</span></h2></div>
      <div className="os8-settings">
        <OverswingSoundControls sound={sound}/>
        {fullView&&<button type="button" aria-label="How to play" title="How to play" onClick={()=>setHelpOpen(true)}>?</button>}
            {!isJourney&&!tutorial&&<button className="os8-tutorial-launch" type="button" onClick={()=>{setOpenFactor(null);restart('tutorial');}}>TRAIN</button>}
        {!isJourney&&<select value={s.mode} aria-label="Game mode" onChange={e=>{setOpenFactor(null);restart(e.target.value);}}>
          <option value="short">QUICK</option><option value="match">3 DECKS</option><option value="tutorial">TRAIN</option>
        </select>}
        {!isJourney&&<button title="Restart" aria-label="Restart" onClick={()=>{restart(s.mode);}} type="button">↻</button>}
      </div>
    </header>
    <div className="os8-legend"><span className="os8-redtext">♥ ♦ RIGHT</span><span>♠ ♣ LEFT</span><span>0 = RESET</span><span>PAST {limit} = SNAP</span></div>
    <div className="os8-scoreline">
      <div ref={goldTargetRef}><small>{isJourney?'GATE GOLD':'GOLD'}</small><b><GoldAmount value={total}/></b></div>
      <div><small>♨ POT</small><b><Score value={pot}/></b></div>
      <div><small>× MULTIPLIER</small><b><Score value={multiplier} delay={50} format>×</Score></b></div>
      <div><small>BANK NOW</small><b><Score value={payout} delay={100} gold prefix="+"/></b></div>
    </div>
    <section className="os8-meter" ref={meterRef} aria-label={'Swing '+sayDirection(d.S)}>
        <DoomFire className="os8-meter-fire" width={92} height={36}/>
        <FlameMeter position={d.S} limit={limit} action={s.lastAction}/>
      {impact&&<SwingImpact key={impact.serial} impact={impact}/>}
      <div className="os8-zero-warning">ZERO BREAK = RESET MULTIPLIERS · CROSS ZERO = SWING</div>
    </section>
    {tutorial&&<section className="os8-tutorial" aria-live="polite" aria-label="Required tutorial step">
      {!s.tutorialIntroDone?<div className="os8-tutorial-intro">
        <div className="os8-tutorial-head"><strong>FOUR BASICS</strong><span>BEFORE YOU PLAY</span></div>
        <div className="os8-tutorial-glossary">
          {OVERSWING_TUTORIAL_INTRO.map(item=><div className="os8-tutorial-term" key={item.term}>
            <strong>{item.term}</strong><span>=</span><span>{item.text}</span>
          </div>)}
        </div>
        <button type="button" className="os8-start-tutorial" onClick={()=>dispatch({type:'tutorial-start'})}>GOT IT — START</button>
      </div>:tutorialStep?<><div className="os8-tutorial-head"><strong>STEP {s.tutorialStep+1} / {OVERSWING_TUTORIAL_STEPS.length}</strong><span>FOLLOW THE HIGHLIGHT</span></div>
        <div className="os8-tutorial-progress"><span style={{width:((s.tutorialStep+1)/OVERSWING_TUTORIAL_STEPS.length*100)+'%'}}/></div>
        <h3>{tutorialStep.title}</h3>
        <p>{tutorialStep.instruction}</p>
        <small>{tutorialStep.why}</small>
      </>:<><h3>TUTORIAL COMPLETE!</h3><p>You know all three multipliers, the STEER cost, and the risks. Ready to play?</p>
        <button type="button" onClick={()=>restart('short')}>PLAY A GAME</button>
        <button type="button" onClick={()=>restart('tutorial')}>REPLAY TUTORIAL</button>
      </>}
      {tutorialStep&&s.tutorialIntroDone&&<button type="button" className="os8-tutorial-exit" onClick={()=>restart('short')}>EXIT TUTORIAL</button>}
    </section>}
    {guidedActionFirst&&actionButtons}
    {multiplierDetails}
    <section ref={potSectionRef} className={'os8-pot'+(potCrack?' os8-pot-breaking':'')}>
      <div className="os8-section-heading"><h3>♨ POT CARDS</h3><span>{d.pot.length} cards · {pot} pts</span></div>
      <div className="os8-potcards" ref={potTargetRef}>
        {(fullView?d.pot.slice(-6):d.pot).map(c=>
          <Card key={c} id={c} mini potCard
            flightHidden={flight?.destination==='pot'&&flight.card===c}/>)}
        {fullView&&d.pot.length>6&&
          <span className="os8-pot-overflow" aria-label={(d.pot.length-6)+' more cards'}>+{d.pot.length-6}</span>}
        {!d.pot.length&&<span className="os8-empty">EMPTY</span>}
      </div>
    </section>
    <section className="os8-hand">
      <div className="os8-section-heading"><h3>YOUR HAND · STEER</h3><span>DECK {deckRemaining} · HAND {d.hand.length}/{d.handCap}</span></div>

      <div className="os8-handcards" ref={handContainerRef}>
        {Array.from({length:MAX_HAND_SLOTS},(_,index)=>{
          const id=d.hand[index];
          if(id==null){
            const locked=index>=d.handCap;
            return <span key={'slot-'+index}
              className={'os8-hand-slot '+(locked?'os8-hand-slot-locked':'os8-hand-slot-empty')}
              aria-label={locked?'Locked hand slot':'Empty hand slot'}>
              {locked&&<span aria-hidden="true">×</span>}
            </span>;
          }
          const o=applySwing(d.S,d.W,signed(id),limit);
          const royal=royalRank(id);
          const snapRisk=royal==='Q'?
            Math.abs(d.S+12)>limit&&Math.abs(d.S-12)>limit:o.snap;
          const caption=snapRisk?'SNAP':royal==='K'?'CROWN +'+(d.crownBonus||0)+'%':royal==='J'?'SCOUT':royal==='Q'?'MIRROR':d.S!==0&&o.S===0?'ZERO BREAK':d.plays===0||o.swung?'POT +'+rank(id):d.W>0?'SWING −1':'DISCARD';
          const allowed=legal.some(a=>a.type==='steer'&&a.index===index);
          const highlighted=tutorial&&allowed;
          return <span className="os8-hand-slot os8-hand-slot-occupied" key={id}>
            <Card id={id} handCard chosen={highlighted}
              onClick={allowed?event=>doSteer(index,event.currentTarget):null}
              caption={caption} flightHidden={summonFlight?.card===id}/>
          </span>;
        })}
      </div>
      {canCarry&&<div className="os8-carry-options" aria-label="Select one Royal to carry">
        <strong>KEEP ONE ROYAL FOR NEXT HAND</strong>
        <div>{legal.filter(a=>a.type==='carry').map(a=>
          <button type="button" key={a.index} onClick={()=>dispatch(a)}>KEEP {name(d.hand[a.index])}</button>)}</div>
      </div>}
    </section>
    {!guidedActionFirst&&actionButtons}
    <footer className="os8-footer">
      <span>{s.mode==='match'?'Deck '+(s.dealIndex+1)+'/3 · ':''}{d.pos}/{d.deck.length} drawn</span>
      <details><summary>Rules & multipliers</summary>
        <p>Start with up to 8 cards. Hearts and diamonds move right. Spades and clubs move left. Same-suit STEER cards in the Pot earn a Resonance bonus. Exceed the level's SNAP limit and lose the Pot.</p>
        <p>FLIP draws a random card into the Pot. Consecutive noncrossing FLIPs grow FLIP: ×2, ×3, ×4… Crossing zero grows JACKPOT instead.</p>
        <p>Crossing zero with FLIP raises SWING and adds +1 JACKPOT tier. A noncrossing FLIP lowers SWING by 1 and keeps JACKPOT unchanged.</p>
        <p>ZERO BREAK: Land exactly on zero to reset all multipliers to ×1, but keep the Pot. SNAP: Go past {limit} on either side and lose the Pot.</p>
        <p>STEER ends the current FLIP streak but preserves FLIP and JACKPOT tiers. Every noncrossing FLIP or STEER costs 1 SWING tier (minimum ×1).</p>
        <p>The first STEER of a Pot, crossing STEER, and ZERO BREAK STEER enter the Pot; other STEER cards are discarded.</p>
        <p>BANK becomes available after at least 2 card actions. Each BANK reduces hand capacity from 8 toward 2 (unless a relic prevents it). If the new limit is exceeded, one random card breaks.</p>
        <p>SUMMON calls a Royal into an empty hand slot (one consecutive call unless Herald is active). Carry one Royal across later refills. A Mirror plays automatically if moving 12 in either direction would SNAP.</p>
      </details>
    </footer>
    {effects}
    {!isJourney&&s.status==='over'&&<div className="os8-complete"><h3>{tutorial?'TRAINING COMPLETE':'DEAL COMPLETE'}</h3><b><GoldAmount value={s.dealTotals.reduce((a,b)=>a+b,0)} size="lg" showLabel/></b><button type="button" onClick={()=>restart(s.mode)}>PLAY AGAIN</button></div>}
  </div>;
}
