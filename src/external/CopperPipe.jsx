import React, {useLayoutEffect, useRef} from 'react';
import './copperPipe.css';

const WIDTH = 400, SCALE = 2;
const {abs, max, min, round, sqrt, hypot} = Math;
const clamp = t => max(0, min(1, t));
const square = t => t*t;
const mix = (a,b,t) => a + (b-a)*t;

// A shared vertical tangent at every station keeps even the return bends smooth.
// Store arc length as well as direction, so sleeves, seams and the travelling
// flame keep their size and speed through the tightest parts of a bend.
function route(points,height) {
  const [x,y] = points[0];
  const side = x < WIDTH/2 ? 1 : -1;
  const start = [x + side*34, height+32];
  const radii = [21,13.7,11.2,9.6,8.4,7,5.8];
  return points.map(([bx,by], i)=>{
    const [ax,ay] = points[i-1] || start;
    const h = ay-by;
    const reach = min(.64, .36 + .16*abs(bx-ax)/h);
    const cx = i ? ax : x - side*min(49,(height-y)*.52);
    const cy = ay-h*(i ? reach : .38);
    const dy = by+h*(i ? reach*.91 : .44);
    const count = Math.ceil((abs(bx-ax)+h)/3.5);
    const path = new Path2D();
    path.moveTo(ax,ay);
    path.bezierCurveTo(cx,cy,bx,dy,bx,by);
    const line=[];
    let length=0;
    for(let j=0;j<=count;j++){
      const t = j/count, u=1-t;
      const x = u*u*u*ax + 3*t*u*u*cx + (3*u+t)*t*t*bx;
      const y = u*u*u*ay + 3*t*u*u*cy + 3*t*t*u*dy + t*t*t*by;
      const dx = u*u*(cx-ax)+2*t*u*(bx-cx);
      const dy0 = u*u*(cy-ay)+2*t*u*(dy-cy)+t*t*(by-dy);
      const speed = hypot(dx,dy0);
      if(j) length+=hypot(x-line[j-1].x,y-line[j-1].y);
      line.push({x,y,tx:dx/speed,ty:dy0/speed,s:length});
    }
    const radius = (radii[i]+radii[i+1])/2;
    return {line,path,length,radius,first:radii[i],last:radii[i+1],
      collar:i && length>90 ? length*(i%2 ? .53 : .42) : -100,
      pitch:length/round(length/(1.48*radius))};
  });
}

// Repeatable grain in object space: the same scratches remain when steel heats.
function grain(x,y){
  let n = Math.imul(x,374761393) + Math.imul(y,668265263);
  n = Math.imul(n ^ n>>>13,1274126177);
  return ((n ^ n>>>16) & 65535)/65535-.5;
}

function metal(data, k, s, n, tx, ty, leg, hot) {
  const r = mix(leg.first,leg.last,s/leg.length);
  if(abs(n)>r*1.43) return;
  const rough = grain(s*2,n*2);
  const patina = grain(s*.6,n*.7)*.5 + grain(s*.27,n*.23)*.5;
  const wear = rough*.15 + patina*.17;
  // Project the circular joints on the curved surface towards the viewer.
  const arc = s + r*(.2-.4*ty)*(sqrt(max(0,1-square(n/r)))-.66);
  const joint = s-leg.collar - (.27-.43*ty)*r*(square(n/(r*1.31))-.3);
  const ring = abs(joint)/r;
  const sleeve = ring < .87;
  const flange = sleeve && ring>.46;
  const seam = arc - leg.pitch*round(arc/leg.pitch);
  const lip = clamp(1-abs(seam+.94)/1.1);
  const radius = r*(sleeve ? (flange ? 1.33 : 1.23) : 1) + (sleeve ? 0 : lip*.7);
  const coverage = clamp((radius-abs(n)+rough*.44)*SCALE+.5);
  if(!coverage)return;

  const v = n/radius;
  const z = sqrt(max(0,1-v*v));
  const light = .38*ty-.92*tx;
  const gleam = v-.66*light+wear*.31;
  const diffuse = clamp(.26 + v*light*.62 + z*.17 + wear);
  const specular = .56/(1+square(gleam*5))+.92/(1+square(gleam*23));
  const rim = clamp((abs(v)-.84)*8)*clamp((1-abs(v))*16)*(.5+v*light*.4);
  let shine = specular + rim*.77;
  let shade = 1;
  if(sleeve){
    const bevel = min(abs(ring-.46),abs(ring-.86))*r;
    shade = .28+.72*clamp(bevel/1.1);
    shine += clamp(1-abs(bevel-.94)*1.35)*(.33+diffuse);
    if(flange)shine *= .74;
    if(!flange){
      // Domed studs, with a dark drilled seat and a bright upper rim.
      const a = joint/r, b = v - round((v+.12)/.705)*.705+.12;
      const d = sqrt(a*a+b*b);
      if(d<.204) {
        shade *= .24 + .85*clamp((.152-d)*20);
        shine = .35 + clamp(1-hypot(a+.054,b-.055)*7)*2.6;
      }
    }
  }else{
    shade = (.32+.68*clamp(abs(seam)*1.22))*(.42+.58*clamp((ring-.87)*2.15));
    shine += lip*(.22+diffuse*.54);
  }
  const value = (1+wear)*shade;
  const steel = (17+diffuse*49+shine*95)*value;
  let red = steel*.78, green = steel, blue = steel*1.24;
  if(hot){
    red = (27+diffuse*66+shine*(sleeve?123:78))*value;
    green = (11+diffuse*33+shine*(sleeve?95:67))*value;
    blue = (12+diffuse*22+shine*(sleeve?58:69))*value;
    if(!sleeve){
      const d = abs(v-light*.155+wear*.11);
      const heat = (.87+wear+.2*grain(s*.14,12))*clamp((ring-.86)*2.1);
      red += heat*(296/(1+square(square(d*5.1))) + 51/(1+square(d*2)));
      green += heat*250/(1+square(d*10));
      blue += heat*109/(1+square(d*19));
    }
  }
  data[k]=red; data[k+1]=green; data[k+2]=blue; data[k+3]=coverage*255;
}

// Rasterise only a narrow strip along each curve. Intersecting the normal
// planes of consecutive samples gives smooth texture coordinates at the turns.
function surface(image, leg, hot){
  const {data,width,height}=image;
  const {line,first}=leg;
  for(let i=1;i<line.length;i++){
    const a=line[i-1], b=line[i];
    const ox=max(abs(a.ty),abs(b.ty))*first*1.42, oy=max(abs(a.tx),abs(b.tx))*first*1.42;
    const x0=max(0,Math.floor((min(a.x,b.x)-ox)*SCALE)), x1=min(width,(max(a.x,b.x)+ox)*SCALE);
    const y0=max(0,Math.floor((min(a.y,b.y)-oy)*SCALE)), y1=min(height,(max(a.y,b.y)+oy)*SCALE);
    for(let j=y0;j<y1;j++){
      const y=(j+.5)/SCALE;
      for(let k=x0;k<x1;k++){
        const x=(k+.5)/SCALE;
        const near=(x-a.x)*a.tx+(y-a.y)*a.ty;
        if(near<0)continue;
        const far=(x-b.x)*b.tx+(y-b.y)*b.ty;
        if(far>=0)continue;
        const t=near/(near-far);
        const tx=mix(a.tx,b.tx,t), ty=mix(a.ty,b.ty,t);
        const n=(y-mix(a.y,b.y,t))*tx-(x-mix(a.x,b.x,t))*ty;
        metal(data,4*(j*width+k),mix(a.s,b.s,t),n,tx,ty,leg,hot);
      }
    }
  }
}

function light(ctx,leg,hot){
  ctx.save();
  ctx.scale(SCALE,SCALE);
  ctx.lineCap='round';
  const r = leg.radius;
  ctx.translate(0,r*.32);
  ctx.strokeStyle='#07061283';
  ctx.lineWidth=2*r;
  ctx.stroke(leg.path);
  // A soft shadow in the snow, surrounded by the reflected light of the core.
  const outer=hot ? r+38 : r+10;
  const glow=ctx.createRadialGradient(0,0,0,0,0,outer);
  glow.addColorStop(0,'#040510a8');
  glow.addColorStop(r/outer,'#04051071');
  if(hot) {
    glow.addColorStop((r+7)/outer,'#ff8b3824');
    glow.addColorStop((r+22)/outer,'#ff7a2e09');
    glow.addColorStop(1,'#ff752000');
  }else glow.addColorStop(1,'#04051000');
  ctx.fillStyle=glow;
  let next=0;
  for(const {x,y,s} of leg.line){
    if(s<next)continue;
    ctx.setTransform(SCALE,0,0,SCALE,x*SCALE,(y+r*.3)*SCALE);
    ctx.fillRect(-outer,-outer,outer*2,outer*2);
    next+=12;
  }
  ctx.restore();
}

// The illustrated interludes give us time to shade one leg per frame.
// Never expose a partial painting. An immediate skip uses the normal path.
const prepared=new WeakMap();
export function preparePipe(points,height,reached){
  const legs=route(points,height);
  const pixels=new ImageData(WIDTH*SCALE,Math.round(height*SCALE));
  let i=0;
  function step(){
    surface(pixels,legs[i],i<=reached);
    if(++i<legs.length)frame=requestAnimationFrame(step);
    else prepared.set(points,{reached,height,pixels});
  }
  let frame=requestAnimationFrame(step);
  return ()=>{
    cancelAnimationFrame(frame);
    prepared.delete(points);
  };
}

function paint(ctx,legs,reached,pixels) {
  if(!pixels){
    pixels=ctx.createImageData(ctx.canvas.width,ctx.canvas.height);
    legs.forEach((leg,i)=>surface(pixels,leg,i<=reached));
  }
  ctx.putImageData(pixels,0,0);
  ctx.save();
  ctx.globalCompositeOperation='destination-over';
  legs.forEach((leg,i)=>light(ctx,leg,i<=reached));
  ctx.restore();
  return pixels;
}

function ignite(ctx,legs,reached,motion,base,settled){
  const {line,length}=legs[reached];
  // Blend only the advancing section each frame. The metal is shaded just
  // once in each state, and all temporary bitmaps go away after the reveal.
  const xs=line.map(p=>p.x), ys=line.map(p=>p.y);
  const left=max(0,Math.floor((min(...xs)-64)*SCALE));
  const top=max(0,Math.floor((min(...ys)-64)*SCALE));
  const w=min(ctx.canvas.width,Math.ceil((max(...xs)+64)*SCALE))-left;
  const h=min(ctx.canvas.height,Math.ceil((max(...ys)+64)*SCALE))-top;
  function layer(){
    const canvas=document.createElement('canvas');
    canvas.width=w;
    canvas.height=h;
    return canvas.getContext('2d');
  }
  const before=layer(), after=layer(), reveal=layer();
  const pixels=paint(ctx,legs,reached-1,base);
  before.drawImage(ctx.canvas,-left,-top);
  surface(pixels,legs[reached],true);
  paint(ctx,legs,reached,pixels);
  after.drawImage(ctx.canvas,-left,-top);
  const start=performance.now();
  let raf;
  function frame(time){
    const progress=clamp((time-start)/1050);
    ctx.clearRect(left,top,w,h);
    if(motion?.matches || progress>=1){
      ctx.drawImage(after.canvas,left,top);
      settled();
      return;
    }
    const s=length*progress;
    const j=max(1,line.findIndex(p=>p.s>=s));
    const a=line[j-1], b=line[j], t=(s-a.s)/(b.s-a.s);
    const x=mix(a.x,b.x,t)*SCALE-left, y=mix(a.y,b.y,t)*SCALE-top;
    const dx=18*SCALE*b.tx, dy=18*SCALE*b.ty;
    const mask=ctx.createLinearGradient(x-dx,y-dy,x+dx,y+dy);
    mask.addColorStop(0,'#000');
    mask.addColorStop(1,'#0000');
    reveal.globalCompositeOperation='copy';
    reveal.drawImage(after.canvas,0,0);
    reveal.globalCompositeOperation='destination-in';
    reveal.fillStyle=mask;
    reveal.fillRect(0,0,w,h);
    ctx.save();
    ctx.translate(left,top);
    ctx.drawImage(before.canvas,0,0);
    ctx.globalCompositeOperation='destination-out';
    ctx.fillStyle=mask;
    ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    ctx.drawImage(reveal.canvas,0,0);
    const radius=32*SCALE;
    const flare=ctx.createRadialGradient(x,y,0,x,y,radius);
    flare.addColorStop(0,'#ffffb8');
    flare.addColorStop(.14,'#ffba34d9');
    flare.addColorStop(.4,'#ff641d5a');
    flare.addColorStop(1,'#ff470000');
    ctx.globalAlpha=clamp((1-progress)*5);
    ctx.fillStyle=flare;
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    ctx.restore();
    raf=requestAnimationFrame(frame);
  }
  frame(start);
  return ()=>cancelAnimationFrame(raf);
}

export default function CopperPipe({points, reached, animate, height}) {
  const ref=useRef(null),lit=useRef(null);
  useLayoutEffect(()=>{
    const ctx=ref.current.getContext('2d');
    if(!ctx)return;
    // On handoff to the player, the last animation frame already holds the
    // finished pipe. An early skip still needs the full static painting.
    const done=lit.current;
    if(!animate&&done?.points===points&&done.reached===reached&&done.height===height)return;
    lit.current=null;
    const legs=route(points,height);
    const motion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const moving=animate&&!motion?.matches&&legs[reached];
    const cached=prepared.get(points);
    const base=cached?.height===height&&cached.reached===(moving?reached-1:reached)?cached.pixels:null;
    if(moving){
      // Ignition modifies the old pixels in place.
      if(base)prepared.delete(points);
      return ignite(ctx,legs,reached,motion,base,()=>{lit.current={points,reached,height};});
    }
    paint(ctx,legs,reached,base);
  },[points,reached,animate,height]);
  return <canvas ref={ref} className="copperPipe" width={WIDTH*SCALE} height={Math.round(height*SCALE)} aria-hidden="true"/>;
}
