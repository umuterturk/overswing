import court from './court.webp';
import halls from './halls.webp';
import tactics from './tactics.webp';
import seals from './seals.webp';
import chapters from '../premium/chapters.webp';
import { ease } from './motion.js';

const panels = {};
function sheet(url, cols, rows, ids) {
  ids.forEach((id, i) => {
    panels[id] = { url, cols, rows, col: i % cols, row: Math.floor(i / cols) };
  });
}
sheet(court, 2, 2, ['J', 'Q', 'K', 'styles']);
sheet(halls, 2, 2, ['codex', 'market', 'daily', 'endless']);
sheet(tactics, 2, 2, ['shield', 'shuffle', 'polarity', 'sets']);
sheet(chapters, 3, 2, ['chapter1', 'chapter2', 'chapter3', 'chapter4', 'chapter5']);
sheet(
  seals,
  3,
  4,
  Array.from({ length: 12 }, (_, i) => 'seal' + i),
);
export const hasPainting = (id) => Object.hasOwn(panels, id);
const { PI, sin, cos } = Math;
const tau = PI * 2;
const gold = '#ffba51',
  ice = '#b4f1ff',
  violet = '#df92ff';
const gems = [
  [500, 235],
  [723, 545],
  [281, 545],
];
const jewels = ['#ff384b', '#27ffad', '#377dff'];
// Keep the effects in the painting's coordinate system, including on narrow phones.
function light(c, x, y, r, color, a, h = r) {
  if (a <= 0) return;
  c.save();
  c.translate(x, y);
  c.scale(r, h);
  c.globalAlpha *= Math.min(1, a);
  const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'transparent');
  c.fillStyle = grad;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
function glint(c, x, y, r, a, color = gold) {
  if (a <= 0) return;
  light(c, x, y, r * 1.6, color, a * 0.78);
  c.save();
  c.globalAlpha *= a;
  c.translate(x, y);
  c.scale(r, r);
  c.fillStyle = '#fff7dd';
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.moveTo(0, 0);
    c.lineTo(-0.11, 0);
    c.lineTo(0, -1);
    c.lineTo(0.11, 0);
    c.rotate(PI / 2);
  }
  c.fill();
  c.restore();
}
function pulse(t, start, len) {
  return sin(PI * ease(start, start + len, t));
}
function ring(c, x, y, r, u, color) {
  if (u <= 0 || u >= 1) return;
  c.save();
  c.globalAlpha *= sin(PI * u) * 0.8;
  c.strokeStyle = color;
  c.lineWidth = 3 * (1 - u) + 0.7;
  c.beginPath();
  c.arc(x, y, r * (1 - (1 - u) ** 3), 0, tau);
  c.stroke();
  c.restore();
}
function motes(c, id, t, count) {
  const snow = id === 'chapter1',
    bubbles = id === 'chapter3',
    spiral = id === 'endless' || id === 'shuffle';
  for (let i = 0; i < count; i++) {
    const u = (i * 0.618 + t * (0.085 + 0.019 * (i % 9))) % 1;
    let x = ((i * 139) % 1000) + sin(t * 1.4 + i) * 19,
      y = snow ? u * 1000 : 998 - u * 1000;
    if (spiral) {
      const a = i * 2.4 + t * 1.8,
        r = (1 - u) * 525;
      x = (id === 'endless' ? 532 : 500) + cos(a) * r;
      y = (id === 'endless' ? 717 : 448) + sin(a) * r * 0.66;
    }
    c.save();
    c.globalAlpha *= sin(PI * u) * 0.78;
    c.beginPath();
    c.ellipse(
      x,
      y,
      1 + (i % 3),
      snow ? 2 + (i % 3) : bubbles ? 3 : 4 + (i % 4),
      spiral ? i * 2.4 + t * 1.8 : sin(i + t) * 0.5,
      0,
      tau,
    );
    if (bubbles) {
      c.strokeStyle = ice;
      c.stroke();
    } else {
      c.fillStyle = snow ? '#fff' : spiral || id === 'Q' ? violet : i % 2 ? '#ff802c' : '#ffe2ab';
      c.fill();
    }
    c.restore();
  }
}

function chapter(c, id, t, u) {
  const flicker = 0.5 + 0.12 * sin(t * 7) + 0.1 * cos(t * 16);
  if (id === 'chapter1') {
    light(c, 224, 594, 140, '#ff8022', flicker);
    for (let i = 0; i < 12; i++) {
      const p = (i / 12 + t * 0.22) % 1;
      light(c, 126 + 60 * p + 12 * sin(i + t), 262 - p * 203, 20 + p * 45, ice, 0.13 * sin(p * PI));
    }
  } else if (id === 'chapter2') {
    light(c, 540, 480, 310, '#ff5d0b', flicker);
    for (let i = 0; i < 18; i++) {
      const p = (t * 0.9 + i * 0.618) % 1;
      light(c, 526 + sin(i) * 36, 498 + 277 * p, 9, '#ffab23', sin(PI * p) * 0.83, 47);
    }
  } else if (id === 'chapter3') {
    for (const [i, x] of [535, 212, 770].entries()) {
      const strike = ease(0.12 + i * 0.17, 0.56 + i * 0.17, u);
      ring(c, x, 316, 241, strike, ice);
      light(c, x, 317, 110, gold, 0.7 * sin(PI * strike));
    }
    for (let i = 0; i < 13; i++)
      light(c, 472 + sin(t * 3 + i) * 112, 632 + i * 12, 76, ice, 0.36, 3);
  } else if (id === 'chapter4') {
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        const p = ((i + t * 0.62) % 9) / 9;
        light(c, 500 + sign * (425 - 288 * p), 120 + 578 * p, 31, gold, 0.53 * sin(PI * p));
      }
    }
    light(c, 497, 733, 560, '#ff5100', flicker * 0.7, 230);
  } else {
    const a = 0.48 * sin(t * 2.6);
    light(c, 500 + sin(a) * 656, 770, 140, gold, 0.36, 21);
    glint(c, 747, 428, 82, pulse(t % 2.4, 0.4, 1.35));
    light(c, 502, 595, 180, '#ff9422', 0.38 * pulse(u, 0.35, 0.55));
  }
}

function accents(c, id, t, u) {
  const beat = pulse(u, 0.12, 0.4),
    shine = 0.58 + 0.2 * sin(t * 4);
  const stars = (list, color = gold) =>
    list.forEach(([x, y], i) =>
      glint(c, x, y, 69, pulse((t + 3 - i * 0.28) % 3, 0.05, 1.15), color),
    );
  switch (id) {
    case 'J':
      stars([
        [740, 493],
        [463, 365],
        [583, 362],
      ]);
      light(c, 739, 493, 176, gold, beat);
      break;
    case 'Q':
      stars(
        [
          [146, 393],
          [852, 396],
          [501, 203],
          [523, 741],
        ],
        violet,
      );
      for (const side of [-1, 1]) {
        const p = ease(0.08, 0.46, u);
        light(c, 500 + side * (455 - 210 * p), 175 + p * 377, 60, ice, sin(PI * p) * 0.7, 161);
      }
      break;
    case 'K':
      for (const [i, x] of [402, 447, 529, 603, 657].entries()) {
        const p = (t * 0.78 + i * 0.48) % 1;
        light(c, x, 212 + p * p * (296 + i * 11), 11, gold, sin(PI * p), 35);
      }
      stars([
        [503, 123],
        [361, 257],
        [605, 216],
      ]);
      break;
    case 'codex':
      light(c, 500, 554, 245, gold, beat * 0.86 + 0.18, 304);
      for (let i = 0; i < 3; i++) {
        const a = t * 1.63 + i * 2.094;
        glint(c, 500 + 151 * cos(a), 251 + 63 * sin(a), 25, 0.77);
      }
      stars([
        [358, 463],
        [681, 463],
        [499, 728],
      ]);
      break;
    case 'market':
      stars([
        [406, 688],
        [559, 702],
        [793, 653],
        [190, 741],
      ]);
      light(c, 128, 167, 132, gold, shine);
      break;
    case 'styles':
      stars([
        [254, 395],
        [752, 410],
        [505, 383],
      ]);
      light(c, 500, 392, 142, gold, beat);
      break;
    case 'daily':
      for (let i = 0; i < 19; i++) {
        const s = (t * 1.75 + i * 0.618) % 1;
        light(c, 507 + sin(i) * 3, 426 + 182 * s * s, 5, gold, 0.85, 16);
      }
      light(c, 500, 607, 164, '#ff830c', shine, 44);
      stars([
        [500, 98],
        [499, 773],
      ]);
      break;
    case 'endless':
      glint(c, 526 + 185 * cos(PI + u * PI), 275 + 185 * sin(PI + u * PI), 82, 0.86);
      light(c, 531, 723, 135, violet, beat * 0.35);
      break;
    case 'shield':
      for (let i = 0; i < 3; i++)
        ring(c, 500, 469, 430, ease(0.08 + i * 0.07, 0.52 + i * 0.07, u), gold);
      light(c, 500, 462, 192, '#ff6106', shine);
      stars([
        [502, 187],
        [503, 745],
      ]);
      break;
    case 'shuffle':
      for (let i = 0; i < 7; i++) {
        const a = (i * tau) / 7 + t * 2.4;
        glint(c, 490 + cos(a) * 310, 431 + sin(a) * 209, 23, 0.65, violet);
      }
      light(c, 486, 432, 191, violet, beat);
      break;
    case 'polarity':
      for (const [x, color] of [
        [383, '#ff472e'],
        [627, '#37adff'],
      ]) {
        light(c, x, 442, 156, color, 0.44 + 0.35 * sin(t * 5 + (x < 500 ? 0 : PI)));
        ring(c, x, 442, 179, ease(x < 500 ? 0.12 : 0.28, 0.68, u), color);
      }
      break;
    case 'sets':
      gems.forEach(([x, y], i) => {
        const [nx, ny] = gems[(i + 1) % 3];
        const p = ease(0.06 + i * 0.14, 0.26 + i * 0.14, u);
        light(c, x, y, 137, jewels[i], p * 0.69);
        glint(c, x + (nx - x) * p, y + (ny - y) * p, 53, sin(PI * p));
      });
      ring(c, 500, 421, 413, ease(0.46, 0.85, u), gold);
      break;
    default:
      chapter(c, id, t, u);
  }
}

function tile(c, image, layout, size) {
  const { col, row, cols, rows } = layout,
    w = image.width / cols,
    h = image.height / rows;
  c.drawImage(image, col * w + 3, row * h + 3, w - 6, h - 6, 0, 0, size, size);
}
function medal(c, image, layout, u) {
  const stamp = ease(0.05, 0.38, u);
  c.save();
  c.translate(500, 495);
  const size = 689 * (0.47 + 0.53 * stamp + 0.07 * pulse(u, 0.26, 0.54));
  c.rotate((1 - stamp) * -0.34);
  c.translate(-size / 2, -size / 2);
  c.beginPath();
  c.arc(size / 2, size / 2, size * 0.493, 0, tau);
  c.clip();
  tile(c, image, layout, size);
  c.restore();
}
export function createReveal(s) {
  const image = new Image(),
    layout = panels[s.id],
    seal = s.group === 'Seals';
  image.src = layout.url;
  function draw(root, ctx, t, options, budget) {
    const u = Math.min(1, t / s.seconds);
    root.style.setProperty('--arrival', ease(0.19, 0.42, u));
    root.style.setProperty('--words', ease(0.32, 0.5, u));
    root.dataset.frame = t.toFixed(2);
    if (!ctx || !image.complete || !image.naturalWidth) return;
    const canvas = ctx.canvas;
    const height = Math.round((canvas.clientHeight * canvas.width) / canvas.clientWidth) || 1280;
    if (canvas.height !== height) canvas.height = height;
    ctx.fillStyle = '#090206';
    ctx.fillRect(0, 0, canvas.width, height);
    const size = Math.max(canvas.width, height * 0.539);
    ctx.save();
    ctx.translate(canvas.width / 2, 0);
    ctx.scale(size / 1000, size / 1000);
    ctx.translate(-500, 0);
    ctx.save();
    const zoom = 1 + (s.id === 'endless' ? 0.13 * u : 0.088 * (1 - ease(0, 0.63, u)));
    ctx.translate(500, 453);
    ctx.scale(zoom, zoom);
    ctx.translate(-500, -453);
    ctx.globalAlpha = 0.12 + 0.88 * ease(0, 0.24, u);
    if (seal) {
      light(ctx, 500, 480, 534, s.tint, 0.33);
      medal(ctx, image, layout, u);
    } else tile(ctx, image, layout, 1000);
    ctx.globalCompositeOperation = 'screen';
    if (options.light) {
      if (seal) {
        ring(ctx, 500, 495, 451, ease(0.25, 0.76, u), gold);
        glint(ctx, 500 + 316 * cos(t * 2), 495 + 316 * sin(t * 2), 79, 0.83);
      } else accents(ctx, s.id, t, u);
    }
    const count = options.sparks ? Math.floor(budget * 0.54) : 0;
    motes(ctx, s.id, t, count);
    root.dataset.sparks = count;
    ctx.restore();
    const fade = ctx.createLinearGradient(0, 765, 0, 1000);
    fade.addColorStop(0, '#09020600');
    fade.addColorStop(1, '#090206');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 765, 1000, 320);
    ctx.restore();
  }
  return { image, draw };
}
