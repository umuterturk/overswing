import {lightEffects} from './visualEffects.js';
// A short, board-local effect. Sample the path by elapsed time so the impact
// stays synchronized with the DOM animation even when frames are dropped.
export function cast(root, targets, impact, { drain = false, duration = 430, delay = 145, stagger = 0 } = {}) {
  if (lightEffects()) return () => {};
  const box = root.getBoundingClientRect();
  const sprite = root.querySelector('.watcher .oe-sprite');
  const eye = sprite?.getBoundingClientRect();
  const axis = (name) => (parseFloat(sprite.style.getPropertyValue('--eye-' + name)) +
    parseFloat(sprite.style.getPropertyValue('--right-' + name))) / 200;
  // The throne has its king painted into the backdrop.
  const dial = root.querySelector('.dial').getBoundingClientRect();
  const origin = eye?.height ? [eye.left - box.left + axis('x') * eye.width,
    eye.top - box.top + axis('y') * eye.height] :
    [dial.left - box.left + dial.width / 2, dial.top - box.top + dial.height * .22];
  const paths = targets.filter(Boolean).map((el, i) => {
    const r = el.getBoundingClientRect();
    const target = [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2];
    const [a,b] = drain ? [target,origin] : [origin,target];
    const bend = (target[0] < origin[0] ? -1 : 1) * Math.min(48, Math.abs(b[1]-a[1])*.16);
    return { at: impact + stagger*i, point(t) {
      const s = t * (.55 + .45*t);
      return [a[0]+(b[0]-a[0])*s + bend*4*s*(1-s), a[1]+(b[1]-a[1])*s - 65*s*(1-s)];
    }};
  });
  if (!paths.length) return () => {};
  const canvas = document.createElement('canvas');
  canvas.className = 'curseFlight';
  canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:19';
  const scale = Math.min(devicePixelRatio, 1.75);
  canvas.width = box.width*scale;
  canvas.height = box.height*scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  root.append(canvas);
  ctx.scale(scale,scale);
  ctx.lineCap = 'round';
  const heat = drain ? '#ffb727' : '#ff2412';
  const core = drain ? '#fffac4' : '#ffe09b';
  function bloom(x,y,r,color,alpha) {
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(.28,color+'88');
    g.addColorStop(1,color+'00');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  function streak(x,y,u,v,width,color,alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }
  const start = performance.now();
  let frame;
  function paint(now) {
    const ms = Math.max(0,now-start);
    ctx.clearRect(0,0,box.width,box.height);
    for (const {at,point} of paths) {
      const age = ms-at;
      const t = 1 + age/duration;
      if (age>440) continue;
      const charge = Math.max(0,1-Math.abs(age+duration)/delay);
      ctx.globalCompositeOperation = 'lighter';
      if (charge) bloom(...point(0),32,heat,charge);
      if (t<0) continue;
      // Smoke expands and lifts away from the incandescent filament.
      ctx.globalCompositeOperation = 'source-over';
      for(let i=0;i<15;i++){
        const u=i/15, life=(t-u)*duration/330;
        if(life<=0 || life>=1) continue;
        const [x,y]=point(u);
        bloom(x+Math.sin(i*7)*life*14,y-life*24,9+life*22,'#170e16',.42*(1-life));
      }
      ctx.globalCompositeOperation = 'lighter';
      for(let i=0;i<21;i++){
        const u=t-i*.016, w=1-i/21;
        if(u<0 || u>1) continue;
        const [x,y]=point(u), [a,b]=point(Math.max(0,u-.017));
        streak(x,y,a,b,8*w,heat,.42*w);
        streak(x,y,a,b,2.7*w,core,w*w);
        if(i%3===0) bloom(x,y,16*w,heat,w*.54);
        const dx=Math.sin(i*47+u*8)*13*(1-w);
        streak(x+dx,y,a+dx,b,1,core,w*.75);
      }
      if(age<0) {
        const [x,y]=point(t);
        bloom(x,y,29,heat,.92);
        bloom(x,y,6,core,1);
        continue;
      }
      const [x,y]=point(1), f=age/440;
      bloom(x,y,44+22*f,heat,(1-f)**4);
      streak(x-43*f,y,x+43*f,y,2,core,(1-f)**8);
      for(let i=0;i<22;i++){
        const a=i*2.4, speed=24+i*2.5, dx=Math.cos(a)*speed, dy=Math.sin(a)*speed-36;
        const u=x+dx*f,v=y+dy*f+66*f*f;
        streak(u,v,u-dx*.09*(1-f),v-(dy+132*f)*.09*(1-f),i%3===0?1.7:.9,i%3?heat:core,1-f);
      }
    }
    if(ms<impact+stagger*(paths.length-1)+440) frame=requestAnimationFrame(paint);
    else canvas.remove();
  }
  frame=requestAnimationFrame(paint);
  return () => { cancelAnimationFrame(frame); canvas.remove(); };
}
