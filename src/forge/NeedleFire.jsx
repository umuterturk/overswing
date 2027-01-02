import React, { useLayoutEffect, useRef } from 'react';

const { sin, cos, abs, min } = Math;
const defaultRadius = 306;

// The bottom 444 units of the dial viewBox. Leave the SVG flame in place
// for reduced motion and browsers without a 2D context.
export function NeedleFire({ needle, title = false }) {
  const surface = useRef(null);
  // BoardMotion starts (or cancels) Web Animations during a React commit.
  // Check on the next frame, after parent layout effects have also run.
  const changed = useRef(true);
  useLayoutEffect(() => { changed.current = true; });
  useLayoutEffect(() => {
    const canvas = surface.current;
    const ctx = canvas.getContext('2d');
    const pin = needle.current;
    if (!ctx || !pin) return;
    const flame = pin.querySelector('.liveFlame');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame, last, angle, draft, carry, lastSweep, flare, moving, restingTransform;
    const sparks = [], smoke = [];

    function paint(now) {
      frame = requestAnimationFrame(paint);
      // An initial rAF timestamp can precede the synchronous restart paint.
      if (now <= last || (title && now - last < 15)) return;
      if (!title && (changed.current || moving)) {
        moving = pin.getAnimations().length > 0;
        changed.current = false;
      }
      if (now - last < 30 && !sparks.length && !moving) return;
      // Follow the actual eased angle through snaps and rebounds. At rest the
      // pin is static, but reading its computed matrix would flush SVG layout
      // every time the flame flickers. Title swings update the inline rotation.
      let a = angle;
      if (moving || pin.style.transform !== restingTransform) {
        const m = new DOMMatrixReadOnly(getComputedStyle(pin).transform);
        a = Math.atan2(m.b, m.a);
        restingTransform = moving ? undefined : pin.style.transform;
      }
      const dt = min(.05, (now - last) / 1000);
      const delta = !last || now - last > 150 ? 0 : a - angle;
      last = now;
      angle = a;
      draft = draft * Math.exp(-dt * 12) - delta * 110;
      const speed = min(1, abs(delta) / (dt * 7));
      const t = now / 1000;
      const heat = min(1, Math.max(0, (abs(a) - .9) * 3));
      const radius = Number(flame.parentNode.dataset.radius) || defaultRadius;
      const x = radius * sin(a), y = -radius * cos(a);
      ctx.resetTransform();
      ctx.clearRect(0, 0, 900, 444);
      ctx.translate(450, 434);
      ctx.scale(1, .78);

      // One ignition per title sweep. The short fan of sparks gives even a
      // small turn a lift, then the trail follows distance, not frame rate.
      let burst = 0;
      if (title) {
        const motion = min(1, speed * 3);
        if (motion > .07) {
          if (now - lastSweep > 180) burst = 15;
          lastSweep = now;
        }
        flare = burst ? 1 : Math.max(flare * Math.exp(-dt * 6), motion * .78);
        carry += abs(delta) * (74 + 58 * motion);
      } else {
        carry += abs(delta) * (22 + 38 * speed);
      }
      const count = Math.floor(carry);
      carry -= count;
      for (let i = 0; i < count + burst && sparks.length < 88; i++) {
        const b = a - delta * (i + Math.random()) / (count + burst);
        const v = -Math.sign(delta) * (90 + Math.random() * 410) * (title ? .72 + flare * .6 : .6 + speed);
        const lift = title ? Math.random() * 650 - 245 : Math.random() * 460 - 170;
        sparks.push({
          x: radius * sin(b), y: -radius * cos(b),
          vx: cos(b) * v + sin(b) * lift, vy: sin(b) * v - cos(b) * lift - 85,
          life: .22 + Math.random() * .37,
          trail: title ? .018 + Math.random() * .038 : .036,
        });
      }
      if (!smoke.length || smoke.at(-1).age > .08) {
        smoke.push({ x: x + sin(a) * 39, y: y - cos(a) * 39, age: 0, phase: t * 5 });
      }
      // Puffs are oldest first. Canvas ignores negative globalAlpha, which
      // would draw an expired puff at the previous frame's full opacity.
      while (smoke.length && smoke[0].age + dt >= 1) smoke.shift();
      for (const puff of smoke) {
        const u = puff.age += dt;
        puff.y -= dt * 118;
        puff.x += dt * (28 * sin(puff.phase + u * 5) + 13);
        const fog = ctx.createRadialGradient(puff.x, puff.y, 0, puff.x, puff.y, 8 + u * 33);
        fog.addColorStop(0, '#d7c4b2');
        fog.addColorStop(1, '#a6a0ac00');
        ctx.globalAlpha = .17 * (1 - u);
        ctx.fillStyle = fog;
        ctx.fillRect(puff.x - 44, puff.y - 44, 88, 88);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        if ((p.life -= dt) <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        p.vy += 870 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        ctx.globalAlpha = min(1, p.life * 4);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * p.trail, p.y - p.vy * p.trail);
        ctx.strokeStyle = '#ff530099';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = p.life > .23 ? '#fff4ac' : '#ffac30';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.rotate(a);
      // A little play in the heated socket, without shifting the reading.
      ctx.translate(heat * 1.6 * sin(t * 53), -radius);
      for (let i = 0; i < 3; i++) {
        const rise = (t * .87 + i / 3) % 1;
        ctx.globalAlpha = .94 * (1 - rise);
        ctx.fillStyle = '#ffb42f';
        ctx.fillRect(22 * sin(i * 7 + rise * 5), -27 - rise * 65, 3, 5);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      drawFlame(flame, t, heat, Math.max(-56, min(56, draft * (title ? 1.75 : 1))), flare);
    }

    function restart() {
      cancelAnimationFrame(frame);
      drawFlame(flame, 0, 0, 0);
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (reduced.matches || document.hidden) return;
      sparks.length = smoke.length = 0;
      lastSweep = -Infinity;
      angle = carry = draft = last = flare = 0;
      changed.current = true;
      moving = false;
      restingTransform = undefined;
      paint(performance.now());

    }
    restart();
    document.addEventListener('visibilitychange', restart);
    reduced.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', restart);
      reduced.removeEventListener('change', restart);
      drawFlame(flame, 0, 0, 0);
      ctx.resetTransform();
    };
  }, [needle, title]);

  return <canvas ref={surface} width="900" height="444" aria-hidden="true"
    style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '66.6667%', pointerEvents: 'none' }} />;
}

// Keep the flame in the same SVG transform as the brass, even when a
// compositor-driven recoil advances between two particle frames.
const colors = ['#ff4800', '#ff8100', '#ffa100', '#ffcd28', '#fffde0'];

export function Flame({heatId="heat", radius=defaultRadius} = {}) {
  return <g data-radius={radius} transform={'translate(0 -'+radius+')'}>
    <g className="liveFlame">
      <circle r="78" fill={'url(#'+heatId+')'} />
      {tongues(0, 0).map((d, i) => <path key={i} fill={colors[i]} d={d} />)}
    </g>
  </g>;
}

function tongue(x, w, h, lean) {
  return `M${x} 24 C${x-w*1.6} 10 ${x-w+lean*.85} ${-h*.45} ${x+lean} ${-h}
    C${x+w+lean*.4} ${-h*.45} ${x+w*1.45} 12 ${x} 24`;
}

function tongues(t, draft) {
  const bend = draft + 7*sin(12*t) + 4*sin(23*t);
  return [
    tongue(0, 23, 54 + 5*sin(18*t) + 3*sin(31*t), bend),
    tongue(-10, 13, 31 + 11*sin(17*t), bend*.45 - 13),
    tongue(10, 12, 28 + 12*cos(21*t), bend*.5 + 14),
    tongue(0, 17, 40 + 6*cos(19*t), bend*.78),
    tongue(0, 11, 23 + 5*sin(26*t), bend*.38),
  ];
}

function drawFlame(flame, t, heat, draft, flare = 0) {
  flame.setAttribute('transform', `translate(${heat * 1.6 * sin(t * 53)} 0) scale(${1+heat*.16+flare*.22} ${1+heat*.08+flare*.26})`);
  flame.firstElementChild.setAttribute('r', 78 + 6*sin(18*t));
  tongues(t, draft).forEach((d, i) => flame.children[i+1].setAttribute('d', d));
}
