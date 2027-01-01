import {useLightEffects} from '../forge/visualEffects.js';
import React,{useEffect,useRef} from 'react';

// Both paintings use the same 948 × 970 camera. Keep the light pass and
// its occlusion edges in that space, even when the viewport crops the image.
const wave=x=>.5+.5*Math.sin(x);
const life=u=>Math.sin(Math.PI*u);
const doorway=new Path2D('M610 96 L893 0 V885 L757 823 754 727 727 683 717 580 696 516 694 506 627 450 610 445 Z');

function light(ctx,x,y,r,color,alpha,core=0){
  const g=ctx.createRadialGradient(x,y,r*core,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color+'00');
  ctx.fillStyle=g;
  ctx.globalAlpha=alpha;
  ctx.fillRect(x-r,y-r,2*r,2*r);
}

// The tip follows the base with a lag, so a tongue folds as it rises.
function flame(ctx,x,y,height,width,phase,heat){
  const h=height*heat*(.53+.33*wave(phase)+.25*wave(phase*1.73));
  const bend=width*Math.sin(phase*.71),tip=width*Math.sin(phase*.71-1.8);
  const fire=ctx.createLinearGradient(x,y,x,y-h);
  fire.addColorStop(0,'#ff981500');
  fire.addColorStop(.23,'#fff297');
  fire.addColorStop(.47,'#ffb625');
  fire.addColorStop(1,'#ff510015');
  ctx.fillStyle=fire;
  ctx.globalAlpha=.78*heat;
  ctx.beginPath();
  ctx.moveTo(x-width,y);
  ctx.bezierCurveTo(x-width+bend,y-.42*h,x+tip-width*.6,y-.65*h,x+tip,y-h);
  ctx.bezierCurveTo(x+tip-width*.2,y-.52*h,x+width+bend,y-.52*h,x+width,y);
  ctx.fill();
}

function hearth(ctx,t,dawn){
  // A short flare on the strike, then the oven and village lose heat together.
  const cold=dawn?0:Math.min(1,Math.max(0,(t-3.18)/.42));
  const flare=dawn?0:Math.max(0,1-Math.abs(t-3.18)*7);
  const heat=1-cold;
  const flicker=(.32+.28*wave(7*t)+.23*wave(12*t)+.17*wave(19*t))*heat;
  if(heat){
    light(ctx,64,445,211,'#ff780c',.37*flicker+.35*flare);
    light(ctx,236,395,170,'#ff7613',.18*flicker);
    light(ctx,357,276,113,'#ff8a37',.18*flicker);
    light(ctx,338,780,113,'#ff9c22',.15*flicker);
    for(let i=0;i<6;i++){
      const x=dawn?8+i*20:33+i*10;
      const height=dawn?166-17*i:36+44*wave(i*2);
      flame(ctx,x,474-i*(dawn?4:0),height,dawn?17:10,t*(9+i*.6)+i*5,heat);
    }
    for(let i=0;i<18;i++){
      const u=(i*.719+t*(.43+i%5*.11))%1;
      const x=55+Math.sin(i*3.8)*38+u*31*Math.sin(t*2+i);
      const y=478-(159+i%4*16)*u;
      ctx.fillStyle=i%3?'#ffad39':'#fff595';
      ctx.globalAlpha=life(u)*heat;
      ctx.fillRect(x,y,1.6+i%3,3+i%6);
    }
  }
  if(cold){
    light(ctx,60,426,145,'#090916',.97*cold,.41);
    for(const [x,y] of [[686,403],[762,390],[830,401],[873,384]]){
      light(ctx,x,y,26,'#0b1727',.84*cold,.48);
    }
    // Leave a broken line of charcoal underneath the last coal.
    for(let i=0;i<12;i++){
      const x=6+i*11,y=487+5*Math.sin(i*3.3);
      ctx.fillStyle='#200e14';
      ctx.globalAlpha=cold*.93;
      ctx.beginPath();
      ctx.ellipse(x,y,13,6,.4*Math.cos(i*3),0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle='#ea5321';
      ctx.globalAlpha=cold*(.17+.36*wave(i*8+t*4));
      ctx.fillRect(x-5,y-5,6+i%5,1.7);
    }
    const pulse=wave(t*3.8);
    light(ctx,66,488,45,'#fb4a07',cold*(.22+.27*pulse));
    light(ctx,66,488,10,'#ffb72d',cold*(.64+.36*pulse),.21);
  }
}

function snowfall(ctx,t){
  light(ctx,791,148,125,'#a3d8ff',.08+.12*wave(t*.94));
  ctx.save();
  ctx.clip(doorway);
  ctx.fillStyle='#eaf6ff';
  for(let i=0;i<92;i++){
    const depth=(i*.618+.14)%1;
    const u=(i*.453+t*(.072+.13*depth))%1;
    const x=610+(i*113)%333-65*u+21*Math.sin(t*1.35+i)+7*Math.sin(2.6*t+i*.71);
    ctx.globalAlpha=(.25+.65*depth)*Math.min(1,u*9,(1-u)*6);
    ctx.beginPath();
    ctx.ellipse(x,u*880,1+depth*2,1.3+depth**3*4,.46,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
}

// Successive wisps follow a rising, drifting column. They soften and
// separate as they cool, independently for each chimney and the warm loaf.
function vapor(ctx,x,y,h,drift,t){
  for(let i=0;i<16;i++){
    const u=(t*.29+i/16)%1;
    const sway=wave(t*2-u*12)-.5;
    const dx=drift*u+h*(.06+.18*u)*sway;
    light(ctx,x+dx,y-h*u,h*(.065+.16*u),'#fff4da',life(u)*(.1+.12*wave(u*15-t*3)));
  }
}

function sunrise(ctx,t){
  light(ctx,768,233,173,'#ffb733',.13+.12*wave(t*.94));
  light(ctx,768,233,57,'#fffbc7',.27+.38*wave(t*1.3));
  for(const [x,y] of [[638,354],[665,357],[760,356],[846,344],[871,345]]){
    vapor(ctx,x,y,84,23,t+x);
  }
  vapor(ctx,384,687,154,22,t);
  vapor(ctx,420,689,112,-17,t+1.7);
  ctx.fillStyle='#ffefae';
  for(let i=0;i<21;i++){
    const p=i*5.6+t*2;
    ctx.globalAlpha=.85*wave(p)**4;
    ctx.fillRect(721+(i*29)%41+8*Math.sin(p*.67),464+i*4,6+i%7*2,2);
  }
}

export default function BakeryEffects({dawn}){
  const ref=useRef(null);
  const light = useLightEffects();
  useEffect(()=>{
    if (light) return;
    const ctx=ref.current.getContext('2d');
    if(!ctx)return;
    ctx.setTransform(.5,0,0,.5,0,0);
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const start=performance.now();
    let previous=0,frame;
    function draw(now){
      frame=requestAnimationFrame(draw);
      if(now-previous<32)return;
      previous=now;
      const t=(now-start)/1000;
      ctx.clearRect(0,0,948,970);
      hearth(ctx,t,dawn);
      if(dawn)sunrise(ctx,t);
      else snowfall(ctx,t);
    }
    function sync(){
      cancelAnimationFrame(frame);
      if(reduce.matches)ctx.clearRect(0,0,948,970);
      else if(!document.hidden)frame=requestAnimationFrame(draw);
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    reduce.addEventListener('change',sync);
    return ()=>{
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange',sync);
      reduce.removeEventListener('change',sync);
    };
  },[dawn, light]);
  if (light) return null;
  return <canvas ref={ref} className="bakeryEffects" width="474" height="485" aria-hidden="true"
    style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>;
}
