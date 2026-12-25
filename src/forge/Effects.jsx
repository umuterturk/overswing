import { opponentForLevel } from '../external/overswingEnemies.js';
import { enemyArtUrl } from '../external/OverswingEnemy.jsx';
import React, { useState, useEffect, useRef } from 'react';

export function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Reset hints on a decision, never on incidental renders from card flights.
export function useHint(key, enabled) {
  const [hint, set] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    const timers = [2000, 3000, 5000, 8000].map((t) => setTimeout(() => set({ key, t }), t));
    return () => timers.forEach(clearTimeout);
  }, [key, enabled]);
  return hint?.key === key ? hint.t : 0;
}
export function Finger() {
  return (
    <i aria-hidden="true" className="finger">
      <svg viewBox="0 0 46 52">
        <path
          stroke="#260c09"
          strokeWidth="3"
          strokeLinejoin="round"
          fill="#fff0bc"
          d="M13 41V36L3 23V19L7 16L15 22V5L18 2H23L25 5V16L29 13L34 15L35 18H40L43 22V33L38 41Z"
        />
        <path
          fill="#db9859"
          d="M17 23H20V8H17ZM25 17H28V25H25ZM34 19H36V26H34ZM40 24V32L36 39H16V36H32L37 31V24Z"
        />
        <path fill="#fff" d="M18 6H23V10H18ZM20 26H31V32H20Z" />
        <rect
          x="12"
          y="40"
          width="28"
          height="10"
          rx="2"
          fill="#ba3712"
          stroke="#260c09"
          strokeWidth="3"
        />
        <path stroke="#ffcb50" strokeWidth="3" d="M14 43H38" />
      </svg>
    </i>
  );
}

// Ballistic streaks in board coordinates. Each spark bounces off the lower rim.
export function Weld({ boss = false, swing = false, flip = false, ability = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (reduced()) return;
    const c = ref.current,
      ctx = c.getContext('2d');
    if (!ctx) return;
    let x = boss ? 390 : swing ? 265 : 580;
    let y = boss ? 655 : swing ? 932 : 1440;
    let spread = boss ? 30 : 150;
    if (ability || flip) {
      const button = c.parentElement.querySelector(flip ? 'footer .flip' : '.os8-controls button[data-arriving]');
      if (!button) return;
      const bounds = c.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      x = (rect.left + rect.width / 2 - bounds.left) * c.width / bounds.width;
      y = (rect.top + rect.height * .25 - bounds.top) * c.height / bounds.height;
      spread = rect.width * .43 * c.width / bounds.width;
    }
    const particles = Array.from({ length: boss ? 145 : 90 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return {
        x: x + side * spread * Math.random(),
        y,
        vx: side * (100 + Math.random() * 890),
        vy: -200 - Math.random() * (boss ? 1580 : 1190),
        life: 0.25 + Math.random() * 0.68,
      };
    });
    let frame,
      last = performance.now();
    const draw = (now) => {
      const dt = Math.min(0.045, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of particles) {
        if ((p.life -= dt) <= 0) continue;
        p.vy += 3200 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y > y + 120) {
          p.y = y + 120;
          p.vy *= -0.4;
          p.vx *= 0.65;
        }
        ctx.globalAlpha = Math.min(1, p.life * 4);
        for (const [width, color] of [
          [10, '#ff340036'],
          [5, '#ff7600'],
          [2, '#fffac8'],
        ]) {
          ctx.lineWidth = width;
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.021, p.y - p.vy * 0.021);
          ctx.stroke();
        }
      }
      if (particles.some((p) => p.life > 0)) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [boss, swing, ability]);
  return <canvas aria-hidden="true" className="weld" width="780" height="1680" ref={ref} />;
}

export function useArrival(ready, sound) {
  const initial = useRef(ready);
  const audio = useRef(sound);
  audio.current = sound;
  const [stage, set] = useState('');
  useEffect(() => {
    if (!ready || initial.current) return;
    if (reduced()) {
      set('done');
      return;
    }
    const hit = setTimeout(() => {
      set('land');
      audio.current.play({ type: 'forgeHit' });
    }, 720);
    const end = setTimeout(() => set('done'), 1150);
    return () => {
      clearTimeout(hit);
      clearTimeout(end);
    };
  }, [ready]);
  return ready && !initial.current && !reduced() ? stage || 'zoom' : '';
}

export function Conquer({ sound, level }) {
  const [hit, set] = useState(false);
  useEffect(() => {
    if (reduced()) return;
    const timer = setTimeout(() => {
      set(true);
      sound.play({ type: 'forgeHit' });
    }, 630);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="conquer" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="shard"
          style={{
            backgroundImage: 'url(' + enemyArtUrl(level) + ')',
            '--offset': (i - 2) * 15 + '%',
            '--spin': (i - 2) * 17 + 'deg',
            clipPath:
              'polygon(' +
              (i * 20 - 4) +
              '% 0,' +
              (i * 20 + 16) +
              '% 0,' +
              (i * 20 + 24) +
              '% 34%,' +
              (i * 20 + 17) +
              '% 62%,' +
              (i * 20 + 28) +
              '% 100%,' +
              (i * 20 + 8) +
              '% 100%,' +
              (i * 20 - 3) +
              '% 62%,' +
              (i * 20 + 4) +
              '% 34%)',
          }}
        />
      ))}
      {hit && <Weld boss />}
      <strong>
        {opponentForLevel(level).name}
        <br />
        <em>DEFEATED</em>
      </strong>
    </div>
  );
}

// Reopening a saved hand skips the deal and restores the actionable hint.
export function useDeal(active, sound) {
  const resumed = useRef(active);
  const [finished, setFinished] = useState(false);
  const audio = useRef(sound);
  audio.current = sound;
  const dealing = active && !resumed.current && !finished && !reduced();
  useEffect(() => {
    if (!dealing) return;
    const timers = [450, 580, 710, 840].map((ms) =>
      setTimeout(() => audio.current.play({ type: 'dealCard' }), ms),
    );
    timers.push(setTimeout(() => setFinished(true), 1280));
    return () => timers.forEach(clearTimeout);
  }, [dealing]);
  return dealing;
}
