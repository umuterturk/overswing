import {lightEffects} from './visualEffects.js';
import GameIcon from './GameIcon.jsx';
import React,{useEffect,useRef} from 'react';
import {enemyArtUrl} from '../external/OverswingEnemy.jsx';
import {reduced} from './Effects.jsx';
import outer from './gate1.webp';
import furnace from './gate2.webp';
import boss from './gate3.webp';
import halls from '../premium/chapters.webp';
import {storyChapter} from '../premium/story.js';
import './gates.css';


const doors=[
  {art:outer,name:'OUTER GATE',x:58,y:241,bottom:765,lock:535},
  {art:furnace,name:'FURNACE GATE',x:58,y:229,bottom:762,lock:481},
  {art:boss,name:'BOSS GATE',x:58,y:208,bottom:796,lock:524}
];

export function GateTrack({level,gate,mode,wave}){
  return <small className="gateTrack" aria-label={'Level '+level+', gate '+gate+' of 3'}>
    {mode==='daily'?'DAILY':mode==='endless'?'WAVE '+wave:'LV '+level}
    <span aria-hidden="true" className="gateGem"/> GATE {gate}/3
  </small>;
}

const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>clamp(x)**2*(3-2*clamp(x));
const ready=image=>image.complete&&image.naturalWidth;
function glow(ctx,x,y,r,color){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}

// Door coordinates in the 576 x 1024 paintings. Keep the lintel, jambs and
// threshold fixed while the leaves move inside the opening.
function paint(c,images,gate,t,particles,chapter){
  const [door,room,enemy]=images;
  const {x,y,bottom,lock}=doors[gate-1],w=576-x*2,h=bottom-y;
  const open=gate===3?1-(1-clamp((t-1150)/740))**3:ease((t-1060)/1100);
  const walk=ease((t-2030)/980),hit=clamp(1-(t-1040)/460);
  const shake=(t>1040?gate*4*hit:gate===3&&t>430?4:0);
  c.fillStyle='#100207';c.fillRect(0,0,576,1024);
  c.save();
  c.translate(288+shake*Math.sin(t*.11),512+shake*Math.sin(t*.071));
  c.scale(1.045+.09*ease(t/1040)+walk*.89,1.045+.09*ease(t/1040)+walk*.89);
  c.translate(-288,-512);
  c.drawImage(door,0,0,576,1024);
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  c.fillStyle='#170206';c.fillRect(x,y,w,h);
  if(ready(room)){
    // Use the same chapter tile as the board, framed by the open gate.
    const tile=room.naturalWidth/3;
    c.drawImage(room,chapter%3*tile,Math.floor(chapter/3)*tile,tile,tile,
      (576-h)/2,y,h,h);
    c.fillStyle='#09051055';c.fillRect(x,y,w,h);
  }
  if(ready(enemy)){
    c.save();
    const size=[245,365,480][gate-1]+walk*55;
    c.globalAlpha=[.72,.9,1][gate-1];
    c.drawImage(enemy,288-size/2,bottom-size+6,size,size);
    c.restore();
  }
  if(gate===1){
    const lift=Math.round(open*h);
    c.drawImage(door,x,y,w,h,x,y-lift,w,h);
    // The detached chain falls independently of the rising portcullis.
    if(t>1040){
      c.drawImage(door,x,321,w,115,x,451-lift,w,115);
      const fall=(t-1040)/510;
      for(const side of [-1,1]){
        c.save();c.translate(288+side*230,477+fall*fall*570);c.rotate(side*fall*1.3);
        c.scale(-side,1);
        c.beginPath();c.moveTo(0,-22);c.lineTo(22,-22);c.lineTo(22,-10);
        c.lineTo(230,6);c.lineTo(230,40);c.lineTo(22,25);
        c.lineTo(22,36);c.lineTo(0,36);c.closePath();c.clip();
        c.drawImage(door,x,451,w/2,115,0,-26,w/2,115);c.restore();
      }
      c.save();c.translate(288,522+fall*fall*600);c.rotate(fall*2);
      c.drawImage(door,263,482,50,79,-25,-40,50,79);c.restore();
    }
  }else{
    const offset=Math.round(open*w/2);
    for(const side of [-1,1]){
      const left=side===1?288:x;
      c.drawImage(door,left,y,w/2,h,left+side*offset,y,w/2,h);
    }
  }
  c.restore();
  c.globalCompositeOperation='lighter';
  const charge=ease((t-320)/720)*hit;
  if(gate===3)for(const side of [-1,1])glow(c,288+side*34,335,36,'rgba(255,35,0,'+charge+')');
  for(const dx of gate===3?[-140,0,140]:[0]){
    glow(c,288+dx,lock,95+65*charge,'rgba(255,70,0,'+charge+')');
    glow(c,288+dx,lock,40*charge+1,'rgba(255,228,145,'+charge+')');
  }
  if(t>1040){
    glow(c,288,lock,525,'rgba(255,183,95,'+hit*hit+')');
    for(const p of particles){
      const age=(t-1040-p.delay)/1000;
      if(age<0||age>p.life)continue;
      const px=288+p.origin+p.vx*age,py=lock+p.vy*age+690*age*age;
      c.globalAlpha=1-age/p.life;
      if(p.dust)glow(c,px,bottom-130*age,40+age*110,'#bc6e4d66');
      else{
        c.strokeStyle=p.color;c.lineWidth=p.width;c.beginPath();c.moveTo(px,py);
        c.lineTo(px-p.vx*.022,py-(p.vy+1380*age)*.022);c.stroke();
      }
    }
  }
  c.restore();
  c.fillStyle='rgba(13,1,6,'+Math.max(1-clamp(t/230),ease((t-2680)/340))+')';
  c.fillRect(0,0,576,1024);
}

export function GatePassage({gate,level,sound,seal,onFinish}){
  const canvas=useRef(null),finish=useRef(onFinish),audio=useRef(sound);
  finish.current=onFinish;audio.current=sound;
  useEffect(()=>{
    if(reduced()){finish.current();return;}
    const c=canvas.current.getContext('2d',{alpha:false});
    if(!c){finish.current();return;}
    const chapter=storyChapter(level).index;
    const sparks=[
      ['#bfe7ff','#77bfff','#fff7cc'],['#ff781b','#ff3610','#ffe896'],
      ['#45c9ff','#a9ffff','#ffe39e'],['#ffa237','#ff490e','#ffe896'],
      ['#ffd15e','#e99a35','#fff6cb'],
    ][chapter];
    const images=[doors[gate-1].art,halls,enemyArtUrl(level)].map(src=>{
      const image=new Image();image.src=src;return image;
    });
    const light=lightEffects();
    const particles=Array.from({length:light?0:80+gate*28},(_,i)=>({
      origin:gate===3?(i%3-1)*140:0,dust:i%9===0,delay:Math.random()*190,
      vx:(Math.random()-.5)*1120,vy:Math.random()*800-695,
      life:i%9===0?1.65:.35+Math.random()*.68,width:1+Math.random()*4,
      color:sparks[i%3]
    }));
    let frame,start,impact=false,rumble=false,lastPaint=-Infinity;
    const draw=now=>{
      if(start===undefined){
        if(!ready(images[0])){frame=requestAnimationFrame(draw);return;}
        start=now;
      }
      const t=now-start;
      if(t>=3020){finish.current();return;}
      if(t>=400&&!rumble){rumble=true;audio.current.play({type:'gateRumble',gate});}
      if(t>=1040&&!impact){impact=true;audio.current.play({type:'forgeHit'});}
      if(!light || now-lastPaint>=40){
        paint(c,images,gate,t,particles,chapter);
        lastPaint=now;
      }
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    const timeout=setTimeout(()=>finish.current(),4200);
    return ()=>{cancelAnimationFrame(frame);clearTimeout(timeout);};
  },[gate,level]);
  return <div className="forge passage">
    <button type="button" aria-label={'Enter '+doors[gate-1].name+' now'} onClick={onFinish}>
      <canvas width="576" height="1024" ref={canvas}/>
      <span>GATE {gate} / 3<strong>{doors[gate-1].name}</strong></span>
      {seal&&<div className="newSeal" role="status">CODEX SET DISCOVERED
        <strong>{seal.name.toUpperCase()}</strong>
        {seal.ids.map(id=><GameIcon key={id} kind={id}/>)}
      </div>}
      <small>TAP TO SKIP</small>
    </button>
  </div>;
}
