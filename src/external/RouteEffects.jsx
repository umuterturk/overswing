import React,{useLayoutEffect,useRef} from 'react';
import {bosses} from './campaignBalance.js';
import {EnemyPortrait} from './OverswingEnemy.jsx';
import './routeEffects.css';

const light={
  four:'#aedbff',press:'#ff6421',bell:'#64eeff',
  hunger:'#ff5238',chains:'#e3c6ff',clock:'#ffda72'
};
const tau=2*Math.PI;
const clamp=t=>Math.max(0,Math.min(1,t));

// Each boss's rite leaves its own silhouette in the light around the brass rim.
function dial(ctx,rite,t){
  ctx.save();
  ctx.globalAlpha=Math.min(1,t*4,(1-t)*3);
  ctx.strokeStyle=light[rite];
  ctx.fillStyle='#fff2be';
  const radius=64+11*Math.sin(t*Math.PI);
  ctx.lineWidth=1.2;
  ctx.beginPath();
  ctx.arc(0,0,radius,0,tau);
  ctx.stroke();
  ctx.rotate((1-t)**2*(rite==='clock'?-1.6:.7));
  const count={four:4,press:16,bell:3,hunger:24,chains:22,clock:60}[rite];
  for(let i=0;i<count;i++){
    ctx.rotate(tau/count);
    ctx.beginPath();
    switch(rite){
      case 'four':
        ctx.moveTo(-6,radius);
        ctx.lineTo(0,radius-11);
        ctx.lineTo(6,radius);
        ctx.lineTo(0,radius+13);
        ctx.closePath();
        ctx.fill();
        break;
      case 'press':
        ctx.fillRect(-3,radius-8,6,11);
        break;
      case 'bell':{
        const phase=(2*t+i/3)%1;
        ctx.globalAlpha=(1-phase)*Math.sin(Math.PI*t);
        ctx.ellipse(0,52-6*phase,44+47*phase,7+10*phase,0,0,tau);
        break;
      }
      case 'hunger':
        ctx.moveTo(-6,radius);
        ctx.lineTo(0,radius+(i%3?5:12));
        ctx.lineTo(5,radius);
        break;
      case 'chains':
        ctx.ellipse(0,radius,13,i%2?2:6,0,0,tau);
        break;
      case 'clock':
        ctx.fillRect(-1,radius,i%5?1:2,i%5?3:10);
        break;
    }
    ctx.stroke();
  }
  ctx.restore();
}

// A single small, local surface for the flying metal. Positions follow elapsed
// time so a skipped frame can't delay the impact or leave particles on the map.
function Sparks({rite,sound,stamp=false}){
  const canvas=useRef(null);
  const audio=useRef(sound);
  audio.current=sound;
  useLayoutEffect(()=>{
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const ctx=canvas.current.getContext('2d');
    if(motion.matches||!ctx)return;
    ctx.setTransform(2,0,0,2,184,240);
    ctx.lineCap='round';
    const start=performance.now();
    const impact=stamp?230:rite?1160:1050;
    const life=stamp?585:rite?945:545;
    let frame,hit=false,rumble=false;
    function draw(now){
      const ms=now-start;
      ctx.clearRect(-92,-120,184,240);
      if(motion.matches||ms>impact+life)return;
      if(rite&&!rumble&&ms>=515){
        rumble=true;
        if(!document.hidden)audio.current.play({type:'gateRumble',gate:3});
      }
      if(!hit&&ms>=impact){
        hit=true;
        if(!document.hidden)audio.current.play({type:stamp?'forgeHit':rite?'throneImpact':'clockCatch'});
      }
      if(rite&&ms>700)dial(ctx,rite,clamp((ms-700)/1350));
      if(hit){
        const age=(ms-impact)/life;
        for(let i=0;i<(rite?56:32);i++){
          const t=age*(1+i%7*.086);
          if(t>=1)continue;
          const angle=i*2.4;
          const speed=18+i%11*2.6;
          const r=(stamp?34:61)+speed*t;
          const x=Math.cos(angle),y=Math.sin(angle);
          const drift=rite==='bell'?-38:32;
          const px=r*x,py=r*y+drift*t*t-13*t;
          ctx.globalAlpha=(1-t*t)*clamp((92-Math.abs(px))/10);
          ctx.strokeStyle=i%3?light[rite]||'#ff9e37':'#fff4c9';
          ctx.lineWidth=i%4===0?1.8:.9;
          ctx.beginPath();
          ctx.moveTo(px,py);
          ctx.lineTo(px-x*speed*.15,py-(y*speed+drift*2*t-13)*.15);
          ctx.stroke();
        }
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[rite,stamp]);
  return <canvas ref={canvas} className="routeSparks" width="368" height="480"/>;
}

export function Conquest({level,sound,pending=false}){
  return <div className="conquestMark" data-pending={pending||undefined} aria-hidden="true">
    <EnemyPortrait level={level} className="ocm-opponent-art" alt=""/>
    {!pending&&<>
      <Sparks stamp sound={sound}/>
      <b className="conquestStamp">CONQUERED</b>
    </>}
  </div>;
}

export function Entrance({level,sound}){
  const rite=bosses[level]?.[0];
  return <div className="rivalWake" data-rite={rite} style={{'--rite':light[rite]||'#ff9039'}} aria-hidden="true">
    <Sparks rite={rite} sound={sound}/>
  </div>;
}
