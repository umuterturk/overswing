import artwork from './one-flame.webp';
import { ease } from './motion.js';

const catchTime = 3.6;
export const crownCues = [
  [0.12, 'clockTick'],
  [0.7, 'clockTock'],
  [1.28, 'clockTick'],
  [1.86, 'clockTock'],
  [2.44, 'clockTick'],
  [3.02, 'clockTock'],
  [catchTime, 'clockCatch'],
  [5.55, 'throneImpact'],
];
const runes = [
  [106, 498],
  [124, 325],
  [241, 169],
  [699, 169],
  [815, 325],
  [834, 498],
];
const { sin, cos, PI } = Math;

// The shaft and counterweight rotate as one rigid assembly around the top bearing.
// The King's hand and the throne stay on the stationary plate.
function prepare(image) {
  const swinging = new Path2D(
    'M546 -8 L570 -8 L695 402 Q713 401 709 427 L716 445 L711 456 L736 528 L747 532 L761 566 A89 89 0 0 1 805 736 L793 772 L774 746 A89 89 0 0 1 706 588 L695 545 L707 537 L686 463 L676 455 L664 424 L670 411 Z',
  );
  const hall = document.createElement('canvas');
  hall.width = 941;
  hall.height = 1152;
  const h = hall.getContext('2d');
  h.drawImage(image, 0, 0);
  // Restore the matching masonry and clock rim from the opposite side.
  h.save();
  // Cover the fine gold fringe behind the weight, including its finial.
  const repair = new Path2D(swinging);
  repair.moveTo(853, 657);
  repair.arc(764, 657, 89, 0, 2 * PI);
  repair.rect(778, 735, 21, 38);
  h.clip(repair);
  h.translate(941, 0);
  h.scale(-1, 1);
  h.drawImage(image, 0, 0);
  h.restore();
  // Keep the original typography independent of the responsive landscape.
  const type = document.createElement('canvas');
  type.width = 941;
  type.height = 268;
  const ink = type.getContext('2d');
  ink.drawImage(image, 0, -1152);
  ink.clearRect(0, 0, 941, 17);
  const pixels = ink.getImageData(0, 0, 941, 268);
  for (let i = 0; i < pixels.data.length; i += 4)
    pixels.data[i + 3] = 255 * ease(26, 80, pixels.data[i + 1]);
  ink.putImageData(pixels, 0, 0);
  return { hall, swinging, type };
}

function glow(ctx, x, y, w, h, color, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  ctx.globalAlpha = Math.min(1, alpha);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function throne(ctx, image, layers, t, light, released = false) {
  const moving = released || t < catchTime;
  ctx.drawImage(moving ? layers.hall : image, 0, 0, 941, 1152, 0, 0, 941, 1152);
  if (moving) {
    // Stop slightly before the turning point. The last beat is the catch.
    const phase = ((catchTime - t) * PI) / 1.16 + 0.34;
    const angle = released
      ? 0.32 * (1 - cos(((t - 8) * PI) / 1.38))
      : 0.32 * (cos(0.34) - cos(phase));
    ctx.save();
    ctx.translate(558, 0);
    ctx.rotate(angle);
    ctx.translate(-558, 0);
    ctx.clip(layers.swinging);
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
  const moon = ease(1.5, 3, t),
    coal = ease(0, 0.85, t);
  if (moon < 1) {
    const dark = ctx.createRadialGradient(467, 967, 32, 467, 967, 241);
    dark.addColorStop(0, 'rgba(4,3,10,' + (1 - coal) + ')');
    dark.addColorStop(1, '#04030a');
    ctx.globalAlpha = 1 - moon;
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 941, 1152);
    ctx.globalAlpha = 1;
  }
  if (light) {
    ctx.globalCompositeOperation = 'screen';
    glow(ctx, 492, 201, 290, 445, '#8dcbff', 0.32 * sin(PI * ease(1.5, 3.55, t)));
    glow(ctx, 692, 479, 96, 107, '#ffe0a0', 0.82 * sin(PI * ease(catchTime, 3.94, t)));
    ctx.globalCompositeOperation = 'source-over';
  }
  for (const [i, [x, y]] of runes.entries()) {
    const start = 4 + 0.22 * i;
    const lit = ease(start, start + 0.22, t);
    glow(ctx, x, y, 38, 43, '#080917', moon * (1 - lit));
    if (!light) continue;
    ctx.globalCompositeOperation = 'screen';
    glow(
      ctx,
      x,
      y,
      58,
      61,
      '#ff9617',
      lit * (0.38 + 0.59 * (1 - ease(start + 0.21, start + 0.56, t))),
    );
    glow(ctx, x, y, 21, 23, '#ffe6a1', lit * 0.72);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function atmosphere(ctx, t, light, count) {
  const day = ease(1.55, 3, t),
    coal = ease(0, 0.85, t);
  const pulse = 0.55 + 0.24 * sin(6 * t) + 0.14 * sin(11 * t) + 0.07 * sin(19 * t);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  if (light) {
    glow(ctx, 469, 982, 232, 202, '#ff610c', pulse * 0.53 * coal);
    glow(ctx, 465, 1055, 181, 43, '#ff871c', pulse * 0.44 * coal);
    glow(ctx, 469, 1153, 454, 84, '#ff932d', sin(PI * ease(5.55, 6.52, t)) * 0.46);
  }
  // Small tongues curl up from the same coal as the opening.
  for (let i = 0; i < 7; i++) {
    const u = (t * (0.95 + i * 0.065) + i * 0.618) % 1;
    const x = 463 + sin(10 * u + i * 0.24) * 16,
      y = 984 - u * 140;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - 26, y - 28, x + 35, y - 36, x + 10 * sin(t * 7 + i), y - 70);
    ctx.quadraticCurveTo(x + 16, y - 37, x, y);
    ctx.fillStyle = i % 2 ? '#ff7527' : '#ffe98f';
    ctx.globalAlpha = coal * 0.43 * sin(PI * u);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 ? 1 : -1;
    glow(
      ctx,
      470 + side * (372 + 83 * sin(t * 0.28 + i)),
      834 + 20 * sin(t * 0.44 + i * 12),
      148,
      26 + 13 * sin(i + t * 0.6),
      '#a5ccf1',
      day * 0.11,
    );
  }
  // The loose edge on each step lifts in the same draft as the mist.
  ctx.globalCompositeOperation = 'source-over';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(470, 0);
    ctx.scale(side, 1);
    for (let i = 0; i < 3; i++) {
      const x = 106 + i * 55,
        y = 783 + i * 47,
        wind = sin(t * 1.95 + i * 0.8 + side) * 5;
      const fold = ctx.createLinearGradient(x, y, x + 95, y + 42);
      fold.addColorStop(0, 'transparent');
      fold.addColorStop(0.6, '#690c20');
      fold.addColorStop(1, 'transparent');
      ctx.fillStyle = fold;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 29, y + 49 + wind, x + 51, y + 25 + wind, x + 98, y + 48);
      ctx.quadraticCurveTo(x + 26, y + 50 + wind, x, y);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'screen';
  // Reflected firelight travels along the raised velvet folds.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.36 + i / 3) % 1;
      glow(
        ctx,
        470 + sign * (95 + u * u * 224),
        676 + u * 283,
        18 + u * 32,
        72,
        '#d93519',
        day * 0.19 * sin(PI * u),
      );
    }
  }
  for (let i = 0; i < count; i++) {
    const ember = i % 4 === 0;
    const u = (i * 0.618 + t * (ember ? 0.48 : 0.034)) % 1;
    const x = ember ? 468 + sin(t * 2 + i) * u * 95 : ((i * 137) % 941) + sin(t * 0.62 + i) * 18;
    const y = ember ? 982 - u * 276 : 914 - u * 838;
    ctx.globalAlpha = sin(PI * u) * (ember ? coal * 0.94 : day * 0.57);
    ctx.fillStyle = ember ? '#ff9c36' : '#c6dfff';
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + (i % 3) * 0.39, ember ? 4 : 1.7, sin(t + i) * 0.5, 0, 2 * PI);
    ctx.fill();
  }
  ctx.restore();
}

export function createCrown() {
  const image = new Image();
  image.src = artwork;
  let layers;
  function draw(root, ctx, t, options, budget) {
    if (!ctx || !image.complete || !image.naturalWidth) return;
    layers ??= prepare(image);
    const canvas = ctx.canvas;
    const height = Math.round((941 * canvas.clientHeight) / canvas.clientWidth) || 1672;
    if (canvas.height !== height) canvas.height = height;
    const extra = height - 1672;
    const count = options.sparks ? budget : 0;
    ctx.fillStyle = '#090206';
    ctx.fillRect(0, 0, 941, height);
    ctx.save();
    const zoom = 1 + extra * 0.00032 + 0.035 * (1 - ease(0, 4, t));
    ctx.translate(470, 0);
    ctx.scale(zoom, zoom);
    ctx.translate(-470, 0);
    throne(ctx, image, layers, t, options.light);
    atmosphere(ctx, t, options.light, count);
    const fade = ctx.createLinearGradient(0, 1089, 0, 1152);
    fade.addColorStop(0, 'rgba(9,2,6,0)');
    fade.addColorStop(1, '#090206');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 1089, 941, 68);
    ctx.restore();
    ctx.save();
    const title = ease(5.5, 6.28, t);
    ctx.globalAlpha = title;
    ctx.drawImage(layers.type, 0, 0, 941, 182, 0, 1152 + extra * 0.5 + 15 * (1 - title), 941, 182);
    ctx.globalAlpha = ease(6.24, 7, t);
    ctx.drawImage(layers.type, 0, 182, 941, 86, 0, 1334 + extra * 0.58, 941, 86);
    ctx.restore();
    root.dataset.frame = t.toFixed(2);
    root.dataset.sparks = count;
  }
  return { image, draw };
}

// Reuse the original bearing, moving weight and repaired background when the King lets go.
export function releasePendulum(canvas, still) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const image = new Image();
  let raf,
    layers,
    start,
    last = -Infinity;
  function paint(now) {
    start ??= now;
    if (now - last >= 40 && !document.hidden) {
      const t = 8 + (now - start) / 1000;
      throne(ctx, image, layers, t, true, true);
      atmosphere(ctx, t, true, still ? 0 : 38);
      last = now;
    }
    if (!still) raf = requestAnimationFrame(paint);
  }
  image.onload = () => {
    layers = prepare(image);
    paint(performance.now());
  };
  image.src = artwork;
  return () => {
    image.onload = null;
    cancelAnimationFrame(raf);
  };
}
