export const clamp = (x) => Math.max(0, Math.min(1, x));
export function ease(a, b, t) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const tau = 2 * Math.PI;
function ring(ctx, r, n, start, angle) {
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, start * tau - Math.PI / 2);
  ctx.stroke();
  for (let i = 0; i < Math.floor(start * n); i++) {
    ctx.beginPath();
    ctx.moveTo(0, -r - 2);
    ctx.lineTo(0, -r - (i % 5 ? 6 : 15));
    ctx.stroke();
    if (i % 5 === 0) {
      ctx.beginPath();
      ctx.moveTo(-4, -r - 9);
      ctx.lineTo(0, -r - 17);
      ctx.lineTo(4, -r - 9);
      ctx.lineTo(0, -r - 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.rotate(tau / n);
  }
  ctx.restore();
}
// Pure time sampling keeps sparks, seals and rings identical on a reverse seek.
export function draw(ctx, s, t, f, budget) {
  const { id, tint } = s;
  const vortex = id === 'endless',
    reverse = id === 'oracle',
    impact = ease(0.32, 0.45, t) * (1 - ease(0.45, 0.72, t));
  ctx.clearRect(0, 0, 540, 900);
  ctx.save();
  ctx.translate(270, 365);
  ctx.fillStyle = ctx.strokeStyle = tint;
  if (f.light) {
    const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 315);
    halo.addColorStop(0, tint);
    halo.addColorStop(0.55, tint + '66');
    halo.addColorStop(1, tint + '00');
    ctx.fillStyle = halo;
    ctx.globalAlpha = 0.38 * ease(0, 0.45, t) + impact * 0.58;
    ctx.fillRect(-315, -315, 630, 630);
    ctx.fillStyle = tint;
    ctx.globalAlpha = impact * 0.55;
    ctx.lineWidth = 1 + 4 * (1 - impact);
    ring(ctx, 80 + 230 * ease(0.38, 0.7, t), 5, 1, 0);
  }
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.68 * ease(0, 0.18, t);
  const sign = reverse ? -1 : 1;
  ring(ctx, 192, 60, ease(0.01, 0.43, t), sign * t * 1.2);
  ring(ctx, 216, 15, ease(0.09, 0.5, t), -sign * t * 0.6);
  if (f.light && (reverse || id === 'reaper')) {
    ctx.save();
    ctx.globalCompositeOperation='screen';
    for(let i=0;i<6;i++){
      const phase=t*.7+i*2.4;
      ctx.save();
      ctx.globalAlpha=.24*ease(.1,.5,t);
      ctx.translate(180*Math.cos(phase),118+54*Math.sin(phase*2));
      ctx.rotate(.22*Math.sin(phase));
      ctx.scale(1,.32);
      const haze=ctx.createRadialGradient(0,0,0,0,0,165);
      haze.addColorStop(0,tint);
      haze.addColorStop(1,tint+'00');
      ctx.fillStyle=haze;
      ctx.fillRect(-165,-165,330,330);
      ctx.restore();
    }
    ctx.restore();
  }
  if (vortex || id === 'daily' || s.group === 'Seals') {
    for (let i = 0; i < 6; i++) {
      const u = (i / 6 + t * 1.6) % 1;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.62;
      ring(ctx, 216 * (1 - u), 10, 1, t * 5 + u);
    }
  }
  if (id === 'reaper') {
    // Two hooked blades cross the seal. Sample time instead of accumulating
    // rotation so seeking the cinematic also positions the highlights.
    for(let i=0;i<2;i++){
      const sweep=ease(.18+i*.11,.50+i*.11,t);
      if(sweep===0||sweep===1)continue;
      ctx.save();
      ctx.globalAlpha=Math.sin(sweep*Math.PI);
      ctx.scale(i?-1:1,1);
      ctx.rotate(-1.35+sweep*2.6);
      ctx.translate(0,50);
      ctx.fillStyle='#361317';
      ctx.fillRect(-7,-215,14,580);
      const steel=ctx.createLinearGradient(0,-228,0,-132);
      ['#fff8db','#9d8784','#251d2c','#c33935','#ffedac'].forEach((c,n)=>steel.addColorStop(n/4,c));
      ctx.fillStyle=steel;
      ctx.shadowBlur=17;
      ctx.shadowColor=tint;
      ctx.beginPath();
      ctx.moveTo(-28,-225);
      ctx.quadraticCurveTo(192,-247,298,-19);
      ctx.quadraticCurveTo(151,-173,-32,-152);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle='#ffdb9f';
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.restore();
    }
  }
  let count = 0;
  if (f.sparks)
    for (let i = 0; i < budget; i++) {
      const seed = ((i * 97) % 139) / 139;
      const a = i * 2.39996,
        life = (t - 0.38 - seed * 0.09) * s.seconds;
      const burst = i % 2 && life >= 0 && !vortex;
      const u = burst ? life / (0.4 + seed * 1.1) : (seed + t * sign * (1 + seed)) % 1;
      if (u > 1) continue;
      const p = u < 0 ? 1 + u : u;
      const radius = vortex
        ? 330 * (1 - p)
        : burst
          ? 55 + life * (110 + seed * 310)
          : 270 - 200 * ease(0, 0.38, t) * (1 - ease(0.38, 0.55, t));
      const theta = a + (vortex ? p * 6 : t);
      const x = burst || vortex ? Math.cos(theta) * radius : Math.sin(theta) * radius;
      const y = burst
        ? Math.sin(a) * radius + 320 * life * life - 195 * life
        : vortex
          ? Math.sin(theta) * radius
          : 480 - p * 900;
      ctx.globalAlpha = burst ? 1 - p : Math.sin(p * Math.PI) * 0.87;
      ctx.fillStyle = i % 4 ? tint : '#fff9dd';
      ctx.fillRect(x, y, 1 + seed * 2, burst ? 6 : 2 + 4 * seed);
      count++;
    }
  ctx.restore();
  return count;
}
