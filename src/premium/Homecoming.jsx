import React,{useLayoutEffect,useRef} from 'react';
import './homecoming.css';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

// Two cubic arcs in the visible surface. The first carries the coal across
// the doorway. The second curves down to the actual button on the live map.
function arc(a,b,c,d,t){
  const u=1-t;
  return a*u*u*u+3*b*u*u*t+3*c*u*t*t+d*t*t*t;
}
function point(t,start,end,w,h){
  if(t<.52){
    const u=t/.52;
    return [arc(start.x,.14*w,.51*w,.72*w,u),arc(start.y,.21*h,.41*h,.33*h,u)];
  }
  const u=(t-.52)/.48;
  return [arc(.72*w,.97*w,end.x,end.x,u),arc(.33*h,.26*h,end.y-.11*h,end.y,u)];
}
// The head, its trail and the burst share one texture per cut.
function emberTexture(){
  const tile=document.createElement('canvas');
  tile.width=tile.height=192;
  const ctx=tile.getContext('2d');
  const heat=ctx.createRadialGradient(96,96,0,96,96,96);
  heat.addColorStop(0,'#fffcc4');
  heat.addColorStop(.09,'#ffc33e');
  heat.addColorStop(.25,'#ff751992');
  heat.addColorStop(1,'#ff410000');
  ctx.fillStyle=heat;
  ctx.fillRect(0,0,192,192);
  return tile;
}

function draw(ctx,tile,ms,start,end,w,h,dawn,flight){
  function glow(x,y,r,alpha){
    if(alpha<=0)return;
    ctx.globalAlpha=alpha;
    ctx.drawImage(tile,x-r,y-r,r*2,r*2);
  }
  ctx.clearRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  if(dawn){
    const u=clamp(ms/1100);
    glow(start.x,start.y,w*(.21+.89*u),.64*Math.sin(Math.PI*u));
    // A last drift of warm flour motes catches the light on the way home.
    for(let i=0;i<54;i++){
      const age=u*1.6-i%13/21;
      if(age<=0||age>=1)continue;
      glow(w*((i*.618)%1+.065*Math.sin(i+age*4)),
        h*(.12+i%7*.15-.26*age),w*(.005+i%4*.004),Math.sin(Math.PI*age)*.77);
    }
    return;
  }
  const t=smooth(ms/flight);
  const [x,y]=point(t,start,end,w,h);
  for(let i=38;i>0;i--){
    const u=i/38;
    const k=t-u*.17;
    if(k<0)continue;
    const [px,py]=point(k,start,end,w,h);
    const alpha=(1-u)*(1-smooth((ms-flight+190)/230));
    glow(px,py,w*.018,.28*alpha);
    const phase=i*4.8+ms*.006;
    glow(px+Math.cos(phase)*w*u*.072,py-w*u*(.09+.057*Math.sin(phase)),w*.009,alpha);
  }
  const impact=clamp((ms-flight)/410);
  glow(x,y,w*(.081+.01*Math.cos(ms*.032)+impact*.16),1-impact);
  if(impact>0&&impact<1){
    for(let i=0;i<24;i++){
      const angle=i*2.4,r=w*(.08+i%6*.016)*Math.sqrt(impact);
      glow(x+r*Math.sin(angle),y+r*Math.cos(angle)+impact**2*18,w*.013,1-impact);
    }
  }
}

export default function Homecoming({dawn,replay,boss,onStamp,onIgnite,onFinish}){
  const surface=useRef(null);
  const finish=useRef(onFinish);
  finish.current=onFinish;
  useLayoutEffect(()=>{
    const button=surface.current,root=button.parentElement;
    const outgoing=root.querySelector('.storyFilm,.triumph');
    const map=root.querySelector('.trail');
    const art=outgoing.querySelector('.bakeryArt');
    const station=map.querySelector('.conquering');
    const flight=art?1280:960;
    const canvas=button.firstElementChild;
    const ctx=replay?null:canvas.getContext('2d');
    const tile=ctx&&emberTexture();
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const w=button.clientWidth,h=button.clientHeight;
    const local=(node,x,y,relativeTo=button)=>{
      const bounds=relativeTo.getBoundingClientRect();
      const rect=node.getBoundingClientRect();
      return {x:(rect.left+x*rect.width-bounds.left)*w/bounds.width,
              y:(rect.top+y*rect.height-bounds.top)*h/bounds.height};
    };
    const start=art?(dawn?local(art,.81,.24):local(art,.07,.503)):
      local(outgoing.querySelector('.prizeGold,.storyStage')||outgoing,.5,.45);
    // Normalize out the camera's initial zoom. The pipe starts only after
    // the terrain reaches its final scale.
    const end=station?local(station,.5,.5,station.closest('.routeViewport')):start;
    const scale=Math.min(2,devicePixelRatio);
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
    ctx?.scale(scale,scale);
    outgoing.inert=true;
    button.focus({preventScroll:true});
    let frame,stampedAt,ignitedAt,finished=false;
    const started=performance.now();
    const tick=now=>{
      if(finished)return;
      const ms=now-started;
      if(motion.matches||(replay&&ms>=650)||(dawn&&ms>=1300)||
         (ignitedAt&&now-ignitedAt>=(boss?2310:1760))){
        finished=true;
        finish.current();
        return;
      }
      if(ctx&&!ignitedAt){
        if(ms<flight+410)draw(ctx,tile,ms,start,end,w,h,dawn,flight);
        else ctx.clearRect(0,0,w,h);
      }
      // Measure the hold from the actual preceding frame. A slow device
      // should never begin moving the camera before the seal has landed.
      if(!dawn&&!replay&&!stampedAt&&ms>=flight){
        stampedAt=now;
        onStamp();
      }else if(stampedAt&&!ignitedAt&&now-stampedAt>=870){
        ignitedAt=now;
        onIgnite();
      }
      frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>{
      finished=true;
      cancelAnimationFrame(frame);
      outgoing.inert=false;
    };
  },[dawn,replay,boss]);
  return <button ref={surface} type="button" aria-label="Skip map transition" className="homecoming"
    onClick={onFinish} onKeyDown={e=>{if(e.key==='Escape')onFinish();}}>
    <canvas aria-hidden="true"/>
  </button>;
}
