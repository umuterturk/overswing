import { ease } from './motion.js';
import artwork from './first-dawn.webp';

// Art-space landmarks on the 941 × 1672 master.
const windows = [
  [112, 492, 52],
  [138, 428, 26],
  [40, 449, 23],
  [244, 389, 22],
  [337, 415, 22],
  [367, 447, 19],
  [407, 472, 22],
  [465, 429, 17],
  [503, 398, 17],
  [565, 438, 20],
  [627, 435, 22],
  [683, 442, 24],
  [726, 416, 20],
  [804, 386, 16],
  [609, 334, 18],
  [571, 350, 18],
];
const chimneys = [
  [63, 308],
  [198, 377],
  [324, 365],
  [397, 398],
  [551, 389],
  [700, 401],
  [753, 367],
];
const runes = [
  [169, 192],
  [226, 139],
  [299, 104],
  [376, 80],
  [470, 49],
  [567, 80],
  [641, 103],
  [715, 139],
  [768, 192],
];
const { sin, cos, PI } = Math;
function halo(ctx, x, y, w, h, color, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  ctx.globalAlpha = Math.min(alpha, 1);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  ctx.fillStyle = grad;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

// Wind travels down each loose fold. The upper seam stays pinned, while
// the free edge lifts and turns, exposing a brighter lining.
function cloak(ctx, t, x, y, dx, dy, width, shade, trim) {
  const wind = sin(t * 1.65 + x) * 0.6 + sin(t * 2.8 + y) * 0.4;
  const lift = wind * 12;
  ctx.save();
  ctx.translate(x, y);
  const endY = dy + lift;
  const endX = dx + wind * 6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(dx * 0.32, dy * 0.64, dx * 0.64, dy * 0.8 + lift, endX, endY);
  ctx.quadraticCurveTo(dx * 0.54, dy * 0.78 + lift + width, 0, 0);
  const silk = ctx.createLinearGradient(0, 0, dx, dy);
  silk.addColorStop(0, 'transparent');
  silk.addColorStop(0.45, shade);
  silk.addColorStop(1, trim);
  ctx.fillStyle = silk;
  ctx.fill();
  ctx.restore();
}

function air(ctx, t, day, count) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const u = (i * 0.618 + t * (0.047 + (i % 6) * 0.013)) % 1;
    const x = (i * 179 + 1050 - u * 83 + 18 * sin(i + t * 1.1)) % 990;
    const y = u * 1100;
    ctx.globalAlpha = (0.3 + 0.4 * day) * sin(PI * u);
    ctx.fillStyle = '#fff6ee';
    ctx.beginPath();
    ctx.arc(x, y, 0.9 + (i % 4) * 0.52, 0, 2 * PI);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const u = (t * 0.42 + i * 0.618) % 1;
    halo(
      ctx,
      464 + u * (sin(i * 4) * 39 + 20 * sin(t * 2 + i)),
      979 - u * 161,
      3,
      6,
      '#ff9a32',
      sin(PI * u) * ease(0.1, 1, t),
    );
  }
  ctx.restore();
}

function village(ctx, t, light) {
  const day = ease(2, 4, t);
  const pulse = 0.5 + 0.3 * sin(2 * t) + 0.2 * sin(3.7 * t);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const [i, [x, y]] of chimneys.entries()) {
    const lit = ease(4 + i * 0.18, 4.7 + i * 0.18, t);
    if (!lit) continue;
    for (let j = 0; j < 8; j++) {
      const u = (j / 8 + t * 0.21 + i * 0.32) % 1;
      const r = 5 + u * 18;
      halo(
        ctx,
        x + u * (24 + sin(u * 7 + t + i) * 12),
        y - u * 85,
        r,
        r * 1.4,
        '#fff0dc',
        0.29 * lit * sin(PI * u),
      );
    }
  }
  if (light) {
    halo(ctx, 470, 301, 400, 287, '#ffba58', day * (0.09 + pulse * 0.09));
    for (let i = 0; i < 10; i++) {
      const phase = t * 3 + i * 2;
      halo(
        ctx,
        610 + sin(phase) * 12 - i * 2,
        495 + 6 * i,
        18 + 9 * cos(phase),
        2.6,
        '#ffe5a0',
        day * (0.6 + 0.35 * sin(phase)),
      );
    }
  }
  ctx.restore();
  for (const [i, [x, y, r]] of windows.entries()) {
    const lit = ease(4 + i * 0.102, 4.38 + i * 0.102, t);
    halo(ctx, x, y, r * 1.6, r * 1.6, '#130f21', day * (1 - lit));
    if (light) {
      ctx.globalCompositeOperation = 'screen';
      halo(
        ctx,
        x,
        y,
        r,
        r,
        '#ffab42',
        lit * (0.35 + 0.1 * sin(t * 3 + i) + 0.52 * (1 - ease(4.38 + i * 0.102, 5 + i * 0.102, t))),
      );
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}

// Build the sky mask once. Keep the golden arch dormant until the final cue.
function prepare(image) {
  const layer = document.createElement('canvas');
  layer.width = 941;
  layer.height = 225;
  const ctx = layer.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, 941, 225);
  for (let i = 0; i < data.data.length; i += 4) {
    const x = (i / 4) % 941,
      y = Math.floor(i / 4 / 941);
    const radius = Math.hypot(x - 470, y - 475);
    const ring = radius > 353 && radius < 438 && Math.abs(x - 470) < 318;
    const ink = ring
      ? ease(96, 180, data.data[i + 1]) * ease(45, 94, data.data[i] - data.data[i + 2])
      : 0;
    data.data[i] = 83;
    data.data[i + 1] = 49;
    data.data[i + 2] = 64;
    data.data[i + 3] = ink * 242;
  }
  ctx.putImageData(data, 0, 0);
  // Isolate the gold type so extra spacing never exposes image strip edges.
  const type = document.createElement('canvas');
  type.width = 941;
  type.height = 286;
  const lettering = type.getContext('2d');
  lettering.drawImage(image, 0, -1120);
  const pixels = lettering.getImageData(0, 0, 941, 286);
  for (let i = 0; i < pixels.data.length; i += 4)
    pixels.data[i + 3] = 255 * ease(22, 78, pixels.data[i + 1]);
  lettering.putImageData(pixels, 0, 0);
  return { sky: layer, type };
}

export function createDawn() {
  const image = new Image();
  image.src = artwork;
  let mask;
  function draw(root, ctx, t, options, budget) {
    if (!ctx || !image.complete || !image.naturalWidth) return;
    mask ??= prepare(image);
    const canvas = ctx.canvas;
    const height = Math.round((941 * canvas.clientHeight) / canvas.clientWidth) || 1672;
    if (canvas.height !== height) canvas.height = height;
    const extra = height - 1672;
    const day = ease(2, 4, t),
      coal = ease(0, 1.35, t);
    ctx.fillStyle = '#090206';
    ctx.fillRect(0, 0, 941, height);
    ctx.save();
    // Share extra height between the landscape and the typography on tall phones.
    const scale = 1 + extra * 0.00031;
    ctx.scale(scale, scale);
    ctx.translate((941 / scale - 941) / 2, 0);
    ctx.drawImage(image, 0, 0, 941, 1120, 0, 0, 941, 1120);
    cloak(ctx, t, 144, 674, -161, 114, 29, '#651020', '#c04928');
    cloak(ctx, t, 405, 693, -123, 180, 21, '#17121b', '#9f642d');
    cloak(ctx, t, 806, 679, 130, 155, 24, '#590c1b', '#9d291d');
    cloak(ctx, t, 691, 734, -95, 154, 15, '#400916', '#8d211c');
    if (t < 4) {
      const night = ctx.createRadialGradient(466, 984, 5, 466, 984, 115 + day * 1080);
      night.addColorStop(0, 'rgba(5,3,14,' + (1 - coal) + ')');
      night.addColorStop(0.65, 'rgba(5,3,14,' + (1 - coal * 0.74) + ')');
      night.addColorStop(1, '#05030e');
      ctx.globalAlpha = 1 - day;
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, 941, 1120);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'screen';
    if (options.light) halo(ctx, 466, 984, 125, 79, '#ff740c', coal * (0.34 + 0.15 * sin(t * 4)));
    if (t > 2 && t < 4.6) {
      // Occlude the painted sun until the moving disk reaches the mountain pass.
      ctx.globalCompositeOperation = 'source-over';
      halo(ctx, 470, 290, 84, 70, '#bf653e', (1 - ease(2.9, 4, t)) * day * 2);
      ctx.globalCompositeOperation = 'screen';
      const sunY = 349 - day * 54;
      halo(ctx, 470, sunY, 175, 118, '#ff9424', sin(PI * ease(2, 4.6, t)));
      halo(ctx, 470, sunY, 27, 24, '#fffad9', sin(PI * ease(2, 4.6, t)));
    }
    ctx.globalCompositeOperation = 'source-over';
    village(ctx, t, options.light);
    if (t < 7.4) {
      ctx.globalAlpha = day * (1 - ease(6, 7.4, t));
      ctx.drawImage(mask.sky, 0, 0);
      ctx.globalAlpha = 1;
    }
    if (options.light) {
      ctx.globalCompositeOperation = 'screen';
      for (const [i, [x, y]] of runes.entries()) {
        const start = 6 + Math.min(i, 8 - i) * 0.22;
        halo(
          ctx,
          x,
          y,
          64,
          64,
          '#ffb228',
          ease(start, start + 0.29, t) * (0.17 + 0.74 * (1 - ease(start + 0.29, start + 0.8, t))),
        );
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const count = options.sparks ? budget : 0;
    if (count) air(ctx, t, day, count);
    const fade = ctx.createLinearGradient(0, 1045, 0, 1120);
    fade.addColorStop(0, 'rgba(9,2,6,0)');
    fade.addColorStop(1, '#090206');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 1045, 941, 78);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighten';
    const title = ease(6.65, 7.45, t);
    ctx.globalAlpha = title;
    ctx.drawImage(mask.type, 0, 0, 941, 190, 0, 1120 + extra * 0.49 + 14 * (1 - title), 941, 190);
    ctx.globalAlpha = ease(7.35, 8, t);
    ctx.drawImage(mask.type, 0, 190, 941, 96, 0, 1310 + extra * 0.56, 941, 96);
    ctx.restore();
    root.dataset.frame = t.toFixed(2);
    root.dataset.sparks = count;
  }
  return { image, draw };
}
