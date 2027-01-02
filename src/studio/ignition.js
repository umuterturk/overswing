import { ease } from './motion.js';
import url from './last-flame.webp';

// All coordinates are in the approved 941 × 1672 illustration. Keep the
// lettering separate from the moving camera and the interactive Skip target.
export const ignitionCues = [
  [0.08, 'gateRumble'],
  [1.4, 'forgeHit'],
  [3.2, 'discovery'],
];
const tau = Math.PI * 2;
const runes = [
  [103, 562],
  [88, 455],
  [103, 344],
  [147, 253],
  [230, 182],
  [333, 131],
  [470, 85],
  [608, 131],
  [710, 182],
  [793, 253],
  [837, 344],
  [852, 455],
  [837, 562],
];

function glow(ctx, x, y, w, h, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function furnace(ctx, t, light, plate) {
  const coal = ease(0.6, 1.4, t);
  const rise = ease(1.4, 2.4, t);
  const pulse = light
    ? 0.5 + 0.22 * Math.sin(t * 5) + 0.15 * Math.sin(t * 11) + 0.11 * Math.sin(t * 17)
    : 0;
  ctx.save();
  ctx.translate(470, 820);
  const zoom = 1 + 0.09 * (1 - rise) + 0.008 * (1 + Math.sin(t * 1.4));
  ctx.scale(zoom, zoom);
  ctx.translate(-470, -820);

  // Track the ignition front upwards from the grate, leaving the coal
  // visible through a small aperture before the rest of the room lights up.
  ctx.drawImage(plate, 0, 0, 941, 1124, 0, 0, 941, 1124);
  const dark = ctx.createRadialGradient(470, 830, 0, 470, 830, 90 + rise * 1160);
  dark.addColorStop(0, 'rgba(6,1,5,' + (1 - coal) + ')');
  dark.addColorStop(0.34, 'rgba(6,1,5,' + (1 - coal) + ')');
  dark.addColorStop(1, 'rgba(6,1,5,' + (1 - ease(1.85, 2.4, t)) + ')');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 941, 1124);
  ctx.globalCompositeOperation = 'screen';
  if (light) {
    glow(ctx, 470, 827, 150, 90, '#ff7809', coal * (0.82 - 0.62 * rise));
    glow(ctx, 470, 710, 460, 485, '#ff530a', rise * pulse * 0.22);
    glow(ctx, 470, 1000, 320, 96, '#ff790e', rise * pulse * 0.42);
    for (let i = 0; i < 8; i++) {
      const wave = Math.sin(t * 6 + i * 2);
      glow(ctx, 466 + wave * 21, 962 + i * 14, 72 + 28 * wave, 4, '#ffbe50', rise * pulse * 0.66);
    }
  }
  // Independent tongues of fire curl up the central flame. Sample time
  // directly so that seeking, slow motion and replay are deterministic.
  for (let i = 0; i < 12; i++) {
    const u = (t * (0.72 + i * 0.035) + i * 0.618) % 1;
    const x = 468 + Math.sin(i * 19) * 54 * (1 - u) + 34 * Math.sin(8 * u);
    const y = 812 - u * rise * (255 + 65 * Math.cos(i));
    const w = 7 + 17 * (1 - u);
    ctx.globalAlpha = rise * Math.sin(u * Math.PI) * 0.39;
    ctx.fillStyle = i % 3 ? '#ff620a' : '#ffdf60';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x - w * 2, y - 35, x + w * 2, y - 65, x - w, y - 108);
    ctx.bezierCurveTo(x + w * 3, y - 64, x - w, y - 38, x, y);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const [i, [x, y]] of runes.entries()) {
    const start = 2.4 + i * 0.05;
    const lit = ease(start, start + 0.2, t);
    ctx.globalCompositeOperation = 'source-over';
    glow(ctx, x, y, 90, 90, '#1b0905', 0.93 * (1 - lit) * rise);
    ctx.globalCompositeOperation = 'screen';
    if (light)
      glow(
        ctx,
        x,
        y,
        68,
        68,
        '#ffb82b',
        lit * (0.85 - 0.74 * ease(start + 0.2, start + 0.48, t) + pulse * 0.09),
      );
  }
  ctx.restore();
}

function embers(ctx, t, count) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const ash = i % 4 === 0;
    const u = (t * (0.17 + (i % 7) * 0.027) + i * 0.618) % 1;
    const x =
      470 + Math.sin(i * 73) * (ash ? 450 : 95 + 330 * u) + 32 * Math.sin(i + t * 2 + u * 5);
    const y = (ash ? 1020 : 838) - u * 970;
    ctx.globalAlpha = Math.sin(Math.PI * u) * (ash ? 0.46 : ease(1.4, 2, t) * 0.93);
    ctx.fillStyle = ash ? '#ba9184' : i % 3 ? '#ff7923' : '#ffd56d';
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + (i % 2), 2 + (i % 5), Math.sin(i + t) * 0.65, 0, tau);
    ctx.fill();
  }
  ctx.restore();
}

// Remove the dark backing from the two text strips once, so the
// responsive spacing never leaves a visible seam between them.
function readLettering(plate) {
  const lettering = document.createElement('canvas');
  lettering.width = 941;
  lettering.height = 286;
  const layer = lettering.getContext('2d');
  layer.drawImage(plate, 0, -1125);
  const pixels = layer.getImageData(0, 0, 941, 286);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i + 3] = 255 * ease(28, 83, pixels.data[i + 1]);
  }
  layer.putImageData(pixels, 0, 0);
  return lettering;
}

// The gallery owns this plate and its lettering only while the scene is open.
export function createIgnition() {
  const plate = new Image();
  plate.src = url;
  let lettering;
  function draw(root, ctx, t, options, budget) {
    if (!ctx || !plate.complete || !plate.naturalWidth) return;
    lettering ??= readLettering(plate);
    const canvas = ctx.canvas;
    const height = Math.round((941 * canvas.clientHeight) / canvas.clientWidth) || 1672;
    if (canvas.height !== height) canvas.height = height;
    ctx.fillStyle = '#090206';
    ctx.fillRect(0, 0, 941, height);
    const scale = height / 1672;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate((941 / scale - 941) / 2, 0);
    furnace(ctx, t, options.light, plate);
    const count = options.sparks ? Math.floor(budget * 0.68) : 0;
    embers(ctx, t, count);
    const fade = ctx.createLinearGradient(0, 1040, 0, 1124);
    fade.addColorStop(0, 'rgba(9,2,6,0)');
    fade.addColorStop(1, '#090206');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 1040, 941, 100);
    ctx.restore();

    // Preserve the exact custom lettering at every phone aspect ratio.
    ctx.save();
    ctx.globalCompositeOperation = 'lighten';
    const title = ease(3.2, 3.8, t);
    ctx.globalAlpha = title;
    ctx.drawImage(lettering, 0, 0, 941, 186, 0, 1125 * scale + 18 * (1 - title), 941, 186);
    ctx.globalAlpha = ease(3.8, 4.5, t);
    ctx.drawImage(lettering, 0, 186, 941, 100, 0, 1311 * scale, 941, 100);
    ctx.restore();
    root.dataset.sparks = count;
    root.dataset.frame = t.toFixed(2);
  }
  return { image: plate, draw };
}
