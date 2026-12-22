import React, {useLayoutEffect, useRef, useState} from 'react';
import Sound from '../external/OverswingSoundControls.jsx';
import {suits} from './CardFace.jsx';
import {Flame, NeedleFire} from './NeedleFire.jsx';
import cathedral from './cathedral.webp';
import './cathedral.css';

const duration = 880;

// The painted scale has ten divisions on each side. Keep the reading upright
// and drive the same flame, draft and welding sparks as the playable needle.
function Instrument({entering}) {
  const needle = useRef(null);
  const plaque = useRef(null);
  const angle = useRef(15);
  useLayoutEffect(()=>{
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    const from = angle.current;
    let frame, previous, last=-Infinity;
    function draw(degrees) {
      angle.current = degrees;
      needle.current.style.transform = 'rotate('+degrees+'deg)';
      plaque.current.setAttribute('transform','translate(0 -188) rotate('+(-degrees)+')');
      const n = Math.round(degrees/7.6);
      if(previous!==n) plaque.current.lastChild.textContent = n>0?'+'+n:String(n).replace('-','−');
      previous = n;
    }
    function tick(now) {
      if(!entering && now-last<15) {
        frame=requestAnimationFrame(tick);
        return;
      }
      last=now;
      const t = Math.max(0,now-start);
      if(entering) {
        const u = Math.min(1,t/510);
        draw(from*Math.pow(1-u,2)*Math.cos(4*u));
        if(u===1)return;
      } else {
        draw(22.8*Math.cos(t*.00146+.85));
      }
      frame=requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      if(media.matches)draw(entering?0:15);
      else if(!document.hidden)tick(performance.now());
    }
    resume();
    media.addEventListener('change',resume);
    document.addEventListener('visibilitychange',resume);
    return ()=>{
      cancelAnimationFrame(frame);
      media.removeEventListener('change',resume);
      document.removeEventListener('visibilitychange',resume);
    };
  },[entering]);

  return <div className="cathedralDial">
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
        <g ref={needle}>
          <path d="M-11 -42L-4 -306H4L11 -42Z" fill="url(#titleBrass)" stroke="#ffc759" strokeWidth="1.8"/>
          <path d="M-4 -49L0 -297" stroke="#fff6bc" strokeWidth="2.5"/>
          <g ref={plaque}>
            <path d="M-33 -9L-25 -18H25L33 -9V9L25 18H-25L-33 9Z" stroke="url(#titleBrass)" strokeWidth="3" fill="#42190a"/>
            <text textAnchor="middle" y="11" fontSize="31" fontFamily="Georgia,serif" fontWeight="bold" fill="#ffe7ac">+2</text>
          </g>
          <g transform="translate(0 153) scale(.83 1.5)"><Flame heatId="titleHeat"/></g>
        </g>
      </g>
    </svg>
    <NeedleFire needle={needle}/>
  </div>;
}

function Ace({red}) {
  const suit=suits[red?0:2];
  const id=red?'heart':'spade';
  return <div className={'altarCard '+id}>
    <svg viewBox="0 0 120 182">
      <defs>
        <linearGradient id={id+'Stock'} x2=".8" y2="1">
          <stop stopColor="#d99753"/><stop offset=".23" stopColor="#fff2d3"/>
          <stop offset=".72" stopColor="#ffe7bf"/><stop offset="1" stopColor="#bc702e"/>
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="116" height="178" rx="8" fill={'url(#'+id+'Stock)'} stroke="#ffcf86" strokeWidth="3"/>
      <rect x="7" y="7" width="106" height="168" rx="4" fill="none" stroke="#bc854c"/>
      <g fill={red?'#a31c0b':'#20150e'} textAnchor="middle" fontFamily="Patua,serif" fontWeight="bold">
        {[0,180].map(r=><g key={r} transform={'rotate('+r+' 60 91)'}>
          <text x="22" y="35" fontSize="30">A</text>
          <path transform="translate(13 39) scale(1.15)" d={suit}/>
          <path d="M72 12H108V52M92 12L108 28M99 12L108 21" fill="none" stroke="#c88d51"/>
        </g>)}
        <path transform="translate(29 60) scale(3.9)" d={suit}/>
      </g>
    </svg>
  </div>;
}

export default function ForgeHome({sound,entering,onPlay,onEntered}) {
  const root=useRef(null);
  const [missing,setMissing]=useState(false);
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

  return <main ref={root} className={'forge cover'+(entering?' entering':'')} aria-label="Overswing — The Last Flame">
    <div className="sanctuary" aria-hidden="true">
      {missing?<div className="altarFallback">OVERSWING</div>:
        <img src={cathedral} alt="" fetchPriority="high" draggable="false" onError={()=>setMissing(true)}/>}
      <div className="censerMist"/>
      <div className="guardianGaze"/>
      <div className="chapelLight"/>
      <div className="ashDrift">
        {Array.from({length:17},(_,i)=><i key={i} style={{left:(7+i*53%87)+'%',
          animationDelay:-(i*.53)+'s', animationDuration:4+i%5+'s'}}/>)}
      </div>
      <Instrument entering={entering}/>
      <div className="altarDeck">
        <Ace red/><Ace/>
        <svg className="sparkArc" viewBox="0 0 910 340">
          <path id="emberPath" d="M213 86C-34 156 140 274 519 301C790 320 955 169 699 92" fill="none"/>
          {[4,17,33].map((n,i)=><use key={n} href="#emberPath" stroke={i===2?'#ffb245':'#fff3aa'}
            strokeWidth={i+1} strokeDasharray={'1 '+n} strokeLinecap="round" opacity={.5+i*.2}/>)}
        </svg>
      </div>
    </div>
    {!entering&&<Sound sound={sound}/>}
    <button type="button" className="play" aria-label="Play" disabled={entering}
      onClick={onPlay}>{missing&&"PLAY"}</button>
  </main>;
}
