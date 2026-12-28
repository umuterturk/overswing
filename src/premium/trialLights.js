// Coordinates follow the full 852 x 1846 painting. Only the right side of
// each panel needs a transparent light pass. The lettering stays in the DOM.
const tau = Math.PI * 2;
const wave = x => .5 + .5 * Math.sin(x);
const life = x => Math.sin(Math.PI * x);
const ice = '#71e9ff', fire = '#ff8416', violet = '#d982ff';

function glow(ctx, x, y, radius, color, opacity) {
  const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,color);
  gradient.addColorStop(1,color+'00');
  ctx.globalAlpha = opacity;
  ctx.fillStyle = gradient;
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function point(ctx, x, y, size, color, opacity) {
  ctx.fillStyle = color;
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.arc(x,y,size,0,tau);
  ctx.fill();
}

function glint(ctx, x, y, length, angle, intensity) {
  const r = length * intensity;
  if (r < .8) return;
  glow(ctx,x,y,r*1.1,'#ffdc91',.52*intensity);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.fillStyle = '#fffce4';
  ctx.globalAlpha = intensity;
  ctx.beginPath();
  for (let i=0; i<4; i++) {
    ctx.lineTo(0,-r);
    ctx.lineTo(r*.09,-r*.09);
    ctx.rotate(Math.PI/2);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The warm reflections travel across the goldwork in sequence, followed
// by a colder flash that follows the actual facet of the central sapphire.
const tips = [[468,430],[520,410],[605,349],[690,407],[743,426],[597,460]];
function crown(ctx,t) {
  const pulse = wave(t*2);
  glow(ctx,605,483,78,'#187aff',.2+.4*pulse);
  glow(ctx,606,488,28,ice,.14+.38*pulse);
  const sweep = t % 6.4;
  tips.forEach(([x,y],i) => {
    const d = sweep - (.45 + i*.49);
    if (Math.abs(d)<.42) glint(ctx,x,y,i===5?34:24,.2+d,Math.cos(d*3.74)**2);
  });
  const facet = (t+1.2)%4.3;
  if (facet<1) {
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#c3fbff';
    ctx.globalAlpha = life(facet)*.94;
    ctx.beginPath();
    ctx.moveTo(585+22*facet,474-23*facet);
    ctx.lineTo(587+21*facet,503-23*facet);
    ctx.stroke();
  }
  for (let i=0; i<26; i++) {
    const u = (i*.619+t*(.12+i%4*.021))%1;
    const x = 380+(i*131)%434+13*Math.sin(i+u*4);
    const y = 592-u*260;
    if (y>420 && x>460 && x<737) continue;
    point(ctx,x,y,1+i%3*.65,ice,life(u)*(.28+.55*wave(t*4+i)));
  }
}

function hourglass(ctx,t) {
  // Particles narrow at the waist and accelerate toward the lower pile.
  const heat = .46+.18*Math.sin(t*5)+.12*Math.sin(t*9.4);
  glow(ctx,584,908,62,fire,heat);
  glow(ctx,589,1060,63,'#ffaf24',.7-heat*.45);
  for (let i=0; i<46; i++) {
    const u = (i*.618+t*(.86+i%4*.055))%1;
    const v = 2*u-1;
    const y = 966 + v*(v<0 ? 58 : 93*(.44+.56*v));
    const x = 586 + 3*v + (1.3+46*v*v)*Math.sin(i*74);
    point(ctx,x,y,.9+i%3*.52,'#ffef94',life(u)*.97);
  }
  for (const x of [434,736]) {
    const phase = t*8+x;
    glow(ctx,x,1015,64+17*Math.sin(phase),fire,.27+.34*wave(phase*1.7));
  }
  // Tiny jets break away from the braziers, then drift up in the hot air.
  for (let i=0; i<52; i++) {
    const u = (i*.761+t*(.4+i%5*.095))%1;
    const x = (i%2?434:736)+Math.sin(i*17+u*3)*(12+u*38);
    const y = 1030-u*(84+i%9*15);
    ctx.globalAlpha = life(u)*.94;
    ctx.fillStyle = i%3 ? '#ff9d32' : '#ffe399';
    ctx.fillRect(x,y,1.4+i%2,2+i%5);
  }
}

function eclipse(ctx,t) {
  // The lower arc of the sun is occluded by the viaduct. Keep the corona
  // on the exposed upper rim and lead a second light down the bridge.
  const angle = -1.65+.92*Math.sin(t*.55);
  glow(ctx,578+105*Math.cos(angle),1321+105*Math.sin(angle),60,'#ff9a43',.6);
  for (let i=0; i<36; i++) {
    const u = (i*.754+t*(.32+i%4*.07))%1;
    const a = -2.68+((i*17)%37)*.056+.11*u;
    const r = 104 + u*(18+i%6*5);
    ctx.strokeStyle = i%2 ? '#ffbd73' : '#ff99df';
    ctx.globalAlpha = life(u)*.65;
    ctx.lineWidth = 1+i%3*.42;
    ctx.beginPath();
    ctx.arc(578,1321,r,a,a+.063);
    ctx.stroke();
  }
  for (let i=0; i<4; i++) {
    const u = (t*.21+i*.25)%1;
    const a = 1+u*3.05;
    const x = 551+148*Math.cos(a), y = 1381-76*Math.sin(a);
    glow(ctx,x,y,13,violet,.84*life(u));
    point(ctx,x,y,2.4,'#ffddba',life(u));
  }
  for (let i=0; i<24; i++) {
    const u = (i*.783+t*(.09+i%3*.044))%1;
    const x = (i%2 ? 377 : 761) + 65*Math.sin(i*42+u);
    point(ctx,x,1208+u*337,1+i%3*.54,'#efb7ff',life(u)*.85);
  }
  glow(ctx,384,1502+14*Math.sin(t),84,violet,.08+.21*wave(t*1.56));
  glow(ctx,739,1490-12*Math.sin(t),94,violet,.10+.24*wave(t*1.56+3));
}

const scenes = { crownTrial: [286,crown], daily: [716,hourglass], endless: [1146,eclipse] };

export function lightTrials(menu) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const layers = [];
  let frame, previous, t = 0;

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now-previous < 32) return;
    t += Math.min(.08,(now-previous)/1000);
    previous = now;
    for (const {ctx,paint} of layers) {
      ctx.clearRect(0,0,852,1846);
      paint(ctx,t);
    }
  }

  const resize = new ResizeObserver(entries => {
    for (const {target,contentRect} of entries) {
      const layer = layers.find(l => l.ctx.canvas === target);
      if (!layer) continue;
      const ratio = Math.min(2,devicePixelRatio);
      target.width = Math.round(contentRect.width*ratio);
      target.height = Math.round(contentRect.height*ratio);
      const sx = target.width/(852*.64), sy = target.height/430;
      layer.ctx.setTransform(sx,0,0,sy,-852*.36*sx,-layer.top*sy);
      layer.ctx.globalCompositeOperation = 'lighter';
    }
  });

  function stop() {
    cancelAnimationFrame(frame);
    resize.disconnect();
    for (const {ctx} of layers) ctx.canvas.remove();
    layers.length = 0;
  }
  function sync() {
    stop();
    if (reduce.matches || document.hidden) return;
    for (const art of menu.querySelectorAll('.trialArt')) {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      const [top,paint] = scenes[art.dataset.mode];
      layers.push({ctx,top,paint});
      art.appendChild(canvas);
      resize.observe(canvas);
    }
    previous = performance.now();
    frame = requestAnimationFrame(draw);
  }
  sync();
  reduce.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  return () => {
    stop();
    reduce.removeEventListener('change',sync);
    document.removeEventListener('visibilitychange',sync);
  };
}
