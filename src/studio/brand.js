import { ease } from './motion.js';

// Sample in seconds from contact so long trial reveals and short shop reveals
// strike with the same weight, even on a backwards timeline seek.
export function brand(root, art, age, options, budget) {
  const mark = root.querySelector('.relicBrand');
  const ctx = root.querySelector('.brandFire').getContext('2d');
  ctx.clearRect(0, 0, 540, 900);
  const approach = ease(-0.18, 0, age);
  mark.style.opacity = approach;
  if (!approach) return;
  const shake = age < 0 ? 0 : 1 - ease(0, 0.24, age);
  const dx = 6 * shake * Math.sin(age * 118),
    dy = 9 * shake * Math.cos(age * 95);
  art.style.transform += ` translate(${dx * 0.85}%,${dy * 0.6}%)`;
  const scale = 1 + 1.35 * (1 - approach) - 0.09 * shake * Math.sin(age * 60);
  mark.style.transform = `translate(-50%,-50%) translate(${dx / 5.4}cqw,${dy / 5.4}cqw) rotate(-7deg) scale(${scale})`;
  mark.style.filter = options.light ? `brightness(${1 + shake * 1.6})` : 'none';
  if (age < 0) return;
  ctx.save();
  ctx.translate(270 + dx, 518 + dy);
  ctx.rotate((-7 * Math.PI) / 180);
  ctx.globalCompositeOperation = 'lighter';
  const heat = 1 - ease(0.08, 0.83, age);
  if (options.light) {
    ctx.save();
    ctx.scale(1, 0.37);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 218);
    glow.addColorStop(0, '#ffb72e');
    glow.addColorStop(0.65, '#ff3607');
    glow.addColorStop(1, '#d9120000');
    ctx.globalAlpha = 0.34 + 0.66 * heat + (1 - heat) * 0.09 * Math.sin(age * 6);
    ctx.fillStyle = glow;
    ctx.fillRect(-220, -220, 440, 440);
    ctx.restore();
    // Two layers of flame with independently curling tips.
    for (let i = 0; i < 41; i++) {
      const phase = age * 19 + i * 2.4;
      const x = i * 7.1 - 142,
        bend = 7 * Math.sin(phase * 0.7);
      const h = (14 + 9 * Math.sin(phase) + 7 * Math.sin(phase * 0.37)) * (0.78 + 0.7 * heat);
      ctx.fillStyle = i % 2 ? '#ff4b06' : '#ff900d';
      ctx.globalAlpha = 0.52 + 0.21 * heat;
      ctx.beginPath();
      ctx.moveTo(x - 9, -25);
      ctx.bezierCurveTo(x - 6, -34, x + bend, -29 - h * 0.4, x - bend, -29 - h);
      ctx.quadraticCurveTo(x + 10 + bend, -30 - h * 0.25, x + 8, -25);
      ctx.fill();
    }
  }
  if (options.sparks) {
    // Small rising cinders continue after the single burst of welding sparks.
    for (let i = 0; i < budget / 6; i++) {
      const u = (age / (0.9 + (i % 5) * 0.22) + i * 0.618) % 1;
      const x = 135 * Math.sin(i * 2.4) + 14 * u * Math.sin(i + age * 4);
      const y = -30 - u * (50 + (i % 4) * 19);
      ctx.globalAlpha = ease(0.16, 0.65, age) * Math.sin(Math.PI * u);
      ctx.fillStyle = i % 3 ? '#ff8116' : '#ffdc7d';
      ctx.fillRect(x, y, 2, 3 + 3 * (1 - u));
    }
  }
  if (options.sparks && age < 0.86)
    for (let i = 0; i < budget; i++) {
      const seed = ((i * 73) % 101) / 101,
        side = i % 2 ? 1 : -1;
      const a = age - 0.13 * seed,
        life = 0.24 + 0.48 * (((i * 41) % 97) / 97);
      if (a <= 0 || a >= life) continue;
      const vx = side * (90 + seed * 500),
        vy = -220 + 375 * Math.sin(i * 2.4);
      const x = side * (i % 4 < 2 ? 145 : 70 + 72 * Math.cos(i * 3.9)) + vx * a;
      const y = (i % 3 ? -29 : 29) + vy * a + 690 * a * a;
      const tail = 0.015 + 0.049 * (1 - a / life);
      ctx.globalAlpha = (1 - a / life) * (1 - ease(46, 87, y));
      ctx.beginPath();
      ctx.moveTo(x - vx * tail, y - (vy + 1380 * a) * tail);
      ctx.lineTo(x, y);
      ctx.strokeStyle = '#ff5808';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#fff9bc';
      ctx.lineWidth = 1.35;
      ctx.stroke();
      ctx.fillStyle = '#ffffea';
      ctx.fillRect(x - 1, y - 1, 2.5, 2.5);
    }
  ctx.restore();
}
