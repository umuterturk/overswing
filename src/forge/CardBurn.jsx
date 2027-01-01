import {lightEffects} from './visualEffects.js';
import { reduced } from './Effects.jsx';
import './cardBurn.css';

const { abs, floor, max, min, random, sin } = Math;
const clamp = x => min(1, max(0, x));
const ease = t => t * t * (3 - 2 * t);
const duration = 760;

// A tile of turbulent air moves up through the flame. Sampling several scales
// of the same tile keeps the little filaments attached to the larger tongues.
function draft() {
  const air = Float32Array.from({length: 128 * 128}, () => random() - .5);
  const at = (x, y) => air[(x & 127) + ((y & 127) << 7)];
  return (x, y) => {
    const i = floor(x), j = floor(y);
    const u = ease(x - i), v = ease(y - j);
    return (at(i,j) * (1-u) + at(i+1,j) * u) * (1-v)
      + (at(i,j+1) * (1-u) + at(i+1,j+1) * u) * v;
  };
}

// The card is 80 × 112 local units. Only the narrow region around the burn
// line needs a heat field. Its cost stays the same even on high-DPI phones.
function incinerate(canvas, paper) {
  const ctx = canvas.getContext('2d');
  const strip = document.createElement('canvas');
  strip.width = 120;
  strip.height = 104;
  const fire = strip.getContext('2d');
  if (!ctx || !fire) return null;
  const {width, height: rows} = strip;
  const heat = fire.createImageData(width, rows);
  const rgba = heat.data;
  const air = draft();
  ctx.setTransform(canvas.width/240, 0, 0, canvas.height/336, canvas.width/3, canvas.height/2);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, '#ffcc4fca');
  glow.addColorStop(.3, '#ff691184');
  glow.addColorStop(.61, '#ff35002c');
  glow.addColorStop(1, '#ff240000');

  // A single moving edge controls the cutout, toasted paper and spark origins.
  // Its lobes travel at slightly different speeds but never regrow the paper.
  const progress = t => ease(clamp((t - .065) / .79));
  const height = p => 125 - p * 149;
  const edge = (x, p) => height(p) + 5 * sin(x * .11 + p * 6)
    + 6 * sin(x * .069 - p * 3) + air(x * .22, 4) * 9 + air(x * .57, 3) * 4;
  const particles = Array.from({length: 52}, (_, i) => {
    const start = .16 + random() * .57;
    const x = random() * 80;
    return {
      start, x, y: min(112, max(0, edge(x, progress(start)))),
      life: min(1 - start, .16 + random() * .29),
      drift: (x - 40) * .81 + (random() - .5) * 84,
      lift: 63 + random() * 128, angle: random() * 6, ash: i % 4 === 0,
    };
  });

  function paintFire(t) {
    const p = progress(t), top = height(p) - 78;
    const strength = clamp((t - .07) * 7) * clamp((.832 - t) * 7);
    const time = t * 23;
    let clip = 'polygon(0 0,100% 0';
    for (let x = 80; x >= 0; x -= 2) {
      clip += ',' + x * 1.25 + '% ' + (max(0, edge(x, p)) / 1.12).toFixed(1) + '%';
    }
    paper.style.clipPath = clip + ')';

    ctx.save();
    ctx.translate(40, top + 75);
    ctx.scale(94, 61);
    ctx.globalAlpha = strength;
    ctx.fillStyle = glow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();

    rgba.fill(0);
    for (let i = 0; i < width; i++) {
      const x = i - 20;
      const front = edge(min(80, max(0, x)), p);
      const lip = min(112, front);
      const side = abs(x - 40) - 40;
      const ignition = clamp((119 - front) / 9) * clamp((lip + 12) / 14);
      if (!ignition) continue;
      for (let j = 0; j < rows; j++) {
        const y = top + j, d = lip - y;
        if (d < -8) break;
        const k = (j * width + i) * 4;
        // The char is opaque at the lip. Above it the stock darkens gradually.
        if (side < 0 && d >= 0 && d < 23 && y > 0 && y < 112) {
          const scorch = clamp(1.42 - d * .09 + air(x * .31, y * .34) * .52);
          rgba[k] = 209 - scorch * 178;
          rgba[k+1] = 79 - scorch * 68;
          rgba[k+2] = 8;
          rgba[k+3] = scorch * 255 * ignition;
        }
        const drift = air(x * .043, y * .036 + time * .56);
        const u = x + drift * (d * .76 + 1);
        const flicker = air(u * .095, y * .046 + time)
          + air(u * .23, y * .14 + time * 2.2) * .32;
        const fuel = .39 + flicker * .83 + drift * .53
          - max(0, side + 1 + drift * d * .4) * .078
          - max(0,d) * .0135 + min(0,d) * .14;
        const ember = .89 - abs(d) * .28 - max(0, side) * .16 + flicker * .55;
        const f = max(ember, fuel) * ignition;
        if (f <= 0) continue;
        const opacity = clamp(f * 5.4);
        const blend = rgba[k+3] ? opacity : 1;
        rgba[k] += (255 - rgba[k]) * blend;
        rgba[k+1] += (min(255, 17 + f * 360) - rgba[k+1]) * blend;
        rgba[k+2] += (max(0, (f - .50) * 365) - rgba[k+2]) * blend;
        rgba[k+3] += (255 - rgba[k+3]) * opacity;
      }
    }
    fire.putImageData(heat, 0, 0);
    ctx.globalAlpha = clamp((t - .069) * 13);
    ctx.drawImage(strip, -20, top);
    ctx.globalAlpha = 1;
  }

  return t => {
    ctx.clearRect(-80, -168, 240, 336);
    if (t < .07) return;
    if (t < .89) paintFire(t);
    else paper.style.opacity = 0;
    for (const p of particles) {
      const age = (t - p.start) / p.life;
      if (age <= 0 || age >= 1) continue;
      const x = p.x + p.drift * age + 7 * age * sin(age * 8 + p.angle);
      const y = p.y - p.lift * age + (p.ash ? 76 : 32) * age * age;
      ctx.save();
      ctx.translate(x, y);
      ctx.globalAlpha = clamp((1 - age) * 1.8);
      if (p.ash) {
        ctx.rotate(p.angle + age * 9);
        ctx.fillStyle = age < .35 ? '#783111' : '#9e8d7a';
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(-1, 2);
        ctx.lineTo(-2, -2 * sin(age * 12));
        ctx.fill();
      } else {
        ctx.rotate(Math.atan2(p.drift, p.lift - 64 * age));
        const length = max(1.2, p.lift * .055 * (1 - age));
        ctx.save();
        ctx.scale(4, length + 3);
        ctx.fillStyle = glow;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
        ctx.fillStyle = age < .5 ? '#fff4b1' : '#ff9820';
        ctx.fillRect(-.62, -length/2, 1.24, length);
      }
      ctx.restore();
    }
  };
}

// The board holds its original slot until the animation finishes.
// Copy the live SVG and finish, leaving tutorial pointers and input behind.
export function playCardBurn(element, onDone, burnDuration=duration) {
  const rect = element?.getBoundingClientRect();
  const face = element?.querySelector('.cardFace');
  if (!rect?.width || !rect.height || !face || document.hidden) {
    const timer = setTimeout(onDone, 0);
    return () => clearTimeout(timer);
  }
  const layer = document.createElement('div');
  layer.className = 'cardBurn';
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, {
    left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', height: rect.height + 'px',
  });
  const paper = document.createElement('div');
  paper.className = 'cardBurnPaper';
  const style = getComputedStyle(element);
  for (const key of ['background', 'border', 'borderRadius', 'boxShadow']) paper.style[key] = style[key];
  paper.append(face.cloneNode(true));
  layer.append(paper);
  document.body.append(layer);
  const previous = element.style.visibility;
  element.style.visibility = 'hidden';
  const canvas = document.createElement('canvas');
  const pixel = min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(rect.width * 3 * pixel);
  canvas.height = Math.round(rect.height * 3 * pixel);
  const paint = !lightEffects() && !reduced() && incinerate(canvas, paper);
  if (paint) layer.append(canvas);

  let frame, finished = false;
  const start = performance.now();
  const direction = (innerWidth / 2 - rect.left - rect.width / 2) / innerWidth;
  function cleanup() {
    finished = true;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', finish);
    element.style.visibility = previous;
    layer.remove();
  }
  function finish() {
    if (finished) return;
    finished = true;
    // React may commit just after this paint. Keep the consumed face hidden
    // for that last frame so it cannot blink back into the empty slot.
    if (document.hidden) cleanup();
    else {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(cleanup);
    }
    onDone();
  }
  function draw(now) {
    const t = clamp((now - start) / (paint ? burnDuration : 130));
    if (t >= 1) return finish();
    if (paint) {
      const lift = 1 - (1 - clamp(t * 5)) ** 3;
      layer.style.transform = 'translate(' + direction * lift * 61 + '%,'
        + (-lift * 25 - t * 9) + '%) rotate(' + lift * (direction * 8 + sin(t*7)*2)
        + 'deg) scale(' + (1 + .28 * lift) + ')';
      paint(t);
    } else paper.style.opacity = 1 - t;
    frame = requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange', finish);
  frame = requestAnimationFrame(draw);
  return cleanup;
}
