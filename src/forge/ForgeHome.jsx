import React, {useLayoutEffect, useRef, useState} from 'react';
import Sound from '../external/OverswingSoundControls.jsx';
import {signed} from '../external/engines.js';
import {CardFace} from './CardFace.jsx';
import {cardShards} from './CardBreak.jsx';
import {arrowPath, sayDirection} from './direction.js';
import {Flame, NeedleFire} from './NeedleFire.jsx';
import cathedral from './cathedral.webp';
import './cathedral.css';

const duration = 880;
// One optional hand. Every order ends one tick to the right of zero.
const titleHand = [21, 5, 32];
const degreesPerStep = 6.85;

// A phone may reload this entry when it resumes. Keep an exhausted hand
// empty until Play, without writing to the campaign or a shared URL.
function rememberEmptyHand(empty) {
  try {
    const state={...window.history.state};
    if(empty)state.overswingTitleComplete=true;
    else delete state.overswingTitleComplete;
    window.history.replaceState(state,'');
  } catch {} // Restricted embeds still keep the hand in React state.
}

// Fit an enamel strip between the copper edges of the original painting.
// These coordinates follow the artwork's perspective, in its native pixels.
function TitleScale() {
  return <svg className="titleScale" viewBox="0 0 910 1727" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="titleEnamel">
        {['#960500','#480800','#170c09','#0d0807','#181010','#0d0807','#170c09','#480800','#960500']
          .map((color,i)=><stop key={i} offset={i/8} stopColor={color}/>)}
      </linearGradient>
      <linearGradient id="titleEdge" x2="0" y2="1">
        <stop offset=".92" stopColor="white"/><stop offset="1" stopColor="black"/>
      </linearGradient>
      <mask id="titleFiligree">
        <rect x="70" y="700" width="770" height="285" fill="url(#titleEdge)"/>
      </mask>
    </defs>
    <path mask="url(#titleFiligree)" d="M84 985 A377 335 0 0 1 826 985 L752 985 A302 280 0 0 0 158 985Z"
      fill="url(#titleEnamel)"/>
    <g fill="#ffe6aa" textAnchor="middle" fontFamily="Patua, Georgia, serif" fontSize="43">
      <text x="455" y="744">0</text>
      {[-1,1].map(side=><g key={side}>
        <path d={arrowPath} transform={'translate('+(455+side*41)+' 732) scale('+side*.82+' .8)'}/>
        {[[83,738],[158,768],[233,816],[287,875],[324,949]].map(([dx,y],i)=>
          <text key={dx} x={455+side*dx} y={y+14}>{(i+1)*2}</text>)}
      </g>)}
    </g>
  </svg>;
}

function Instrument({entering,position}) {
  const needle = useRef(null);
  const plaque = useRef(null);
  const angle = useRef(0);
  useLayoutEffect(()=>{
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const from = angle.current;
    const to = entering ? 0 : position * degreesPerStep;
    const start = performance.now();
    let frame,previous;
    function draw(degrees) {
      angle.current = degrees;
      needle.current.style.transform = 'rotate('+degrees+'deg)';
      plaque.current.setAttribute('transform','translate(0 -188) rotate('+(-degrees)+') scale(1 1.15)');
      const n = Math.round(degrees/degreesPerStep);
      if(previous===n)return;
      previous = n;
      const side = Math.sign(n);
      const [,arrow,text] = plaque.current.children;
      arrow.setAttribute('transform','translate('+side*15+' 0) scale('+side*.56+' .58)');
      text.setAttribute('x',-side*13);
      text.textContent = Math.abs(n);
    }
    function tick(now) {
      const t = Math.max(0,Math.min(1,(now-start-(entering?0:65))/(entering?490:585)));
      // Brief recoil before settling at the exact mark. A new tap can
      // redirect an unfinished swing from its actual painted angle.
      const phase = t*t*(3-2*t);
      draw(t===1 ? to : to + (from-to)*(1-phase)**2 * Math.cos(phase*2.96));
      if(t<1)frame=requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      if(media.matches||document.hidden||from===to)draw(to);
      else tick(performance.now());
    }
    resume();
    media.addEventListener('change',resume);
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      cancelAnimationFrame(frame);
      media.removeEventListener('change',resume);
      document.removeEventListener('visibilitychange',resume);
    };
  },[entering,position]);

  return <div className="cathedralDial" aria-hidden="true" data-position={position}>
    <svg viewBox="0 114 900 666" preserveAspectRatio="none">
      <defs>
        <linearGradient id="titleBrass">
          {['#502106','#ce6e1a','#fff0a0','#ffbc47','#9b4004','#ffe098','#552406'].map(
            (color,i)=><stop key={i} offset={i/6} stopColor={color}/>)}
        </linearGradient>
        <radialGradient id="titleHeat">
          <stop stopColor="#ffb41a"/><stop offset=".44" stopColor="#ff5300" stopOpacity=".72"/>
          <stop offset="1" stopColor="#ff3600" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <g transform="translate(450 770) scale(1 .78)">
        <g ref={needle} data-needle="">
          <path d="M-11 -42L-4 -306H4L11 -42Z" fill="url(#titleBrass)" stroke="#ffc759" strokeWidth="1.8"/>
          <path d="M-4 -49L0 -297" stroke="#fff6bc" strokeWidth="2.5"/>
          <g ref={plaque}>
            <path d="M-37 -9L-28 -19H28L37 -9V9L28 19H-28L-37 9Z" stroke="url(#titleBrass)" strokeWidth="3" fill="#42190a"/>
            <path d={arrowPath} fill="#ffcf79"/>
            <text textAnchor="middle" y="10" fontSize="29" fontFamily="Patua,serif" fill="#ffe7ac">0</text>
          </g>
          <g transform="translate(0 153) scale(.83 1.5)"><Flame heatId="titleHeat"/></g>
        </g>
      </g>
    </svg>
    <NeedleFire needle={needle} title/>
  </div>;
}

function TitleCard({id,used,entering,onTap}) {
  const delta = signed(id);
  const face = <CardFace id={id}/>;
  if(used)return <span className="altarSlot titleShatter" aria-hidden="true">
    {cardShards.map(({clipPath,dx,dy,turn},i)=>
      <span key={i} className="titleStock" style={{clipPath,'--dx':dx,'--dy':dy,'--spin':turn+'deg'}}>
        {face}
      </span>)}
  </span>;
  return <button type="button" className="altarSlot altarCard" data-delta={delta} disabled={entering}
      aria-label={(delta<0?'Black':'Red')+' card, move '+sayDirection(delta)} onClick={onTap}>
    <span className="titleStock">{face}</span>
  </button>;
}

export default function ForgeHome({sound,entering,onPlay,onEntered}) {
  const root=useRef(null);
  const [missing,setMissing]=useState(false);
  const [used,setUsed]=useState(()=>window.history.state?.overswingTitleComplete ? titleHand : []);
  const position=used.reduce((total,id)=>total+signed(id),0);
  const invited=used.length===titleHand.length;
  const [cleared,setCleared]=useState(invited);
  function tapCard(id) {
    if(entering||invited||used.includes(id))return;
    setUsed(ids=>ids.includes(id)?ids:[...ids,id]);
    sound.titleSwing(Math.sign(signed(id)));
  }
  function play() {
    if(invited)rememberEmptyHand(false);
    onPlay();
  }
  useLayoutEffect(()=>{
    if(!invited||cleared)return;
    rememberEmptyHand(true);
    // Wait only for the shards, never the looping sparks. With reduced
    // motion there are no animations and the empty hand clears immediately.
    const shards=root.current.querySelectorAll('.titleShatter .titleStock');
    const fractures=[...shards].flatMap(shard=>shard.getAnimations().map(a=>a.finished));
    Promise.allSettled(fractures).then(()=>setCleared(true));
  },[invited,cleared]);
  const finish=useRef(onEntered);
  finish.current=onEntered;
  useLayoutEffect(()=>{
    if(!entering)return;
    const cover=root.current;
    const board=cover.parentElement.querySelector('.machine');
    const hub=board?.querySelector('.hubHeat')?.getBoundingClientRect();
    if(!hub || !cover.animate){finish.current();return;}
    const rect=cover.getBoundingClientRect();
    const dial=board.querySelector('.dial').getBoundingClientRect();
    // Map the painted zero (y=730) to the board's 391-unit numeral arc.
    const sy=(dial.height*391*.78/666)/(rect.height*309/1727);
    const delta=(hub.top+hub.height/2-rect.top)/rect.height-1039/1727;
    // The board is already mounted and saved. Settle on its real pivot even
    // when the phone's aspect ratio or safe-area insets change the layout.
    board.inert=true;
    const camera=cover.querySelector('.sanctuary').animate([
      {transform:'translateY(0) scale(1,1)'},
      {transform:'translateY('+delta*65+'%) scale(1.055,'+(1+(sy-1)*.6)+')',offset:.54},
      {transform:'translateY('+delta*100+'%) scale(1,'+sy+')'}
    ],{duration:640,fill:'forwards',easing:'cubic-bezier(.32,0,.16,1)'});
    const settle=cover.querySelector('.cathedralDial').animate([
      {transform:'scale(1)'},{transform:'scale(.72)'}
    ],{duration:610,fill:'forwards',easing:'ease-in-out'});
    const dissolve=cover.animate([{opacity:1,offset:0},{opacity:1,offset:.55},{opacity:0}],
      {duration,fill:'forwards'});
    const done=()=>finish.current();
    dissolve.onfinish=done;
    const timer=setTimeout(done,duration+180);
    return ()=>{
      clearTimeout(timer);
      board.inert=false;
      dissolve.onfinish=null;
      dissolve.cancel();
      camera.cancel();
      settle.cancel();
    };
  },[entering]);

  return <main ref={root} className={'forge cover'+(entering?' entering':'')} data-complete={invited||undefined}
      aria-label="Overswing — The Last Flame">
    <div className="sanctuary" style={{'--art':"url("+cathedral+")"}}>
      {missing?<div className="altarFallback">OVERSWING</div>:
        <img src={cathedral} alt="" fetchPriority="high" draggable="false" onError={()=>setMissing(true)}/>}
      {!missing&&<div className="altarFloor" aria-hidden="true"/>}
      <div className="censerMist"/>
      <div className="guardianGaze"/>
      <div className="chapelLight"/>
      <div className="ashDrift">
        {Array.from({length:17},(_,i)=><i key={i} style={{left:(7+i*53%87)+'%',
          animationDelay:-(i*.53)+'s', animationDuration:4+i%5+'s'}}/>)}
      </div>
      <TitleScale/>
      <Instrument entering={entering} position={position}/>
      <div className="titleShade" aria-hidden="true"/>
      <button type="button" className="play" data-invited={invited||undefined}
        aria-label="Play" disabled={entering} onClick={play}>{missing&&"PLAY"}</button>
      {!cleared&&<div className="altarDeck" role="group" aria-label="Try the pendulum" aria-hidden={invited||undefined}>
        {titleHand.map(id=><TitleCard key={id} id={id} used={used.includes(id)}
          entering={entering} onTap={()=>tapCard(id)}/>)}
        <svg className="sparkArc" aria-hidden="true" viewBox="0 0 910 340">
          <path id="emberPath" d="M213 86C-34 156 140 274 519 301C790 320 955 169 699 92" fill="none"/>
          {[4,17,33].map((n,i)=><use key={n} href="#emberPath" stroke={i===2?'#ffb245':'#fff3aa'}
            strokeWidth={i+1} strokeDasharray={'1 '+n} strokeLinecap="round" opacity={.5+i*.2}/>)}
        </svg>
      </div>}
    </div>
    <span className="titleReading" role="status">Pendulum at {sayDirection(position)}</span>
    {!entering&&<Sound sound={sound}/>}
  </main>;
}
