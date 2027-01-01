import {useLightEffects} from '../forge/visualEffects.js';
import React, { useEffect, useRef } from 'react';
import './atmosphere.css';

const tau = Math.PI * 2;
const cycle = (x) => x - Math.floor(x);
const wave = (x) => 0.5 + 0.5 * Math.sin(x);

// Each surface owns one low-resolution light pass. Coordinates use the visible
// frame rather than the cropped painting so gusts always enter from outside.
function paint(ctx, chapter, time, board) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  const t = time,
    unit = w / 400;
  function light(x, y, r, color, strength) {
    const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    ctx.globalAlpha = strength;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  function shaft(x, drift, color, intensity) {
    ctx.globalAlpha = intensity;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, color);
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x * w, 0);
    ctx.lineTo((x + 0.025) * w, 0);
    ctx.lineTo((x + drift + 0.12) * w, h);
    ctx.lineTo((x + drift - 0.12) * w, h);
    ctx.fill();
  }
  const flicker =
    0.53 + 0.21 * Math.sin(4.6 * t) + 0.16 * Math.sin(8.9 * t) + 0.09 * Math.sin(16.7 * t);
  if (chapter === 0) {
    light(0.78, 0.08, 0.42, '#9bcfff', 0.16 + 0.11 * wave(t * 0.73));
    light(0.06, 0.71, 0.23, '#ff9d46', flicker * 0.43);
  } else if (chapter === 1) {
    const breath = wave(t * 1.52);
    light(0.52, 0.78, 0.68, '#ff5509', 0.13 + 0.22 * breath + 0.16 * flicker);
    light(0.13, 0.58, 0.24, '#ff9027', 0.3 * flicker);
    light(0.91, 0.67, 0.26, '#ff8c27', 0.28 * breath);
  } else if (chapter === 2) {
    for (let j = 0; j < 5; j++)
      shaft(
        0.28 + 0.12 * j,
        -0.26 + 0.09 * Math.sin(t * 0.48 + j * 0.65),
        '#74dfff',
        0.06 + 0.11 * wave(t + j),
      );
    light(0.5, 0.84, 0.65, '#00bde6', 0.16 + 0.09 * wave(t * 1.1));
    // Paired reflections spread out from the two bell strikes.
    if (!board)
      for (let j = 0; j < 4; j++) {
        const age = cycle((t - (j % 2) * 0.48) / 4.6 + Math.floor(j / 2) * 0.5);
        ctx.strokeStyle = '#b5f6ff';
        ctx.globalAlpha = 0.48 * Math.sin(Math.PI * age) * (1 - age);
        ctx.lineWidth = 1.5 * unit;
        ctx.beginPath();
        ctx.ellipse(
          (j < 2 ? 0.34 : 0.7) * w,
          (j < 2 ? 0.8 : 0.72) * h,
          age * 0.28 * w,
          age * 0.033 * h,
          0,
          0,
          tau,
        );
        ctx.stroke();
      }
  } else if (chapter === 3) {
    for (const x of [0.06, 0.94]) light(x, 0.48, 0.23, '#ff861d', 0.15 + 0.31 * flicker);
    light(0.5 + 0.21 * Math.sin(t), 0.94, 0.6, '#ff390c', 0.26 + 0.14 * wave(t * 2.6));
  } else {
    const swing = Math.sin(t * 1.57);
    shaft(0.55, 0.41 * swing, '#ffd477', 0.24);
    light(0.5 + 0.4 * swing, 0.48, 0.27, '#ffd173', 0.22);
    light(0.5, 0.02, 0.44, '#ffdb90', 0.13);
  }
  const count = (board ? 0.72 : 1) * [83, 61, 39, 62, 52][chapter];
  for (let i = 0; i < count; i++) {
    const seed = cycle(i * 0.618034 + 0.13),
      depth = cycle(i * 0.414213 + 0.3);
    const speed = [0.1, 0.3, 0.085, 0.23, 0.055][chapter] * (0.56 + depth);
    const age = cycle(i * 0.723 + t * speed);
    let x = seed,
      y = 1 - age,
      dx = 0,
      dy = 0;
    let color = '#fff4b4';
    const size = (0.55 + depth ** 3 * 1.55) * unit;
    if (chapter === 0) {
      y = age;
      x = cycle(
        seed + age * 0.095 + 0.05 * Math.sin(t * 0.9 + seed * 9) + 0.012 * Math.sin(t * 2 + i),
      );
      color = '#e3f4ff';
    } else if (chapter === 1) {
      x = seed + 0.05 * Math.sin(age * 8 + i) + 0.1 * age * Math.sin(t * 1.6);
      color = i % 3 ? '#ffad45' : '#ffebad';
      dy = size * (1 + 3 * depth);
    } else if (chapter === 2) {
      x = seed + 0.024 * Math.sin(t * 1.7 + i);
      color = '#b1faff';
    } else if (chapter === 3) {
      x = age;
      y = seed - 0.29 * age + 0.05 * Math.sin(t * 1.4 + seed * 9);
      dx = -size * (2 + 4 * wave(t * 1.4));
      dy = size;
      color = i % 4 ? '#ffaf52' : '#ffe8a6';
    } else {
      x = seed + 0.038 * Math.sin(t * 0.72 + i);
    }
    const opacity = Math.min(1, age * 7, (1 - age) * 6) * (0.42 + depth * 0.55);
    const px = x * w,
      py = y * h;
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = size;
    ctx.beginPath();
    if (dx || dy) {
      ctx.moveTo(px, py);
      ctx.lineTo(px + dx, py + dy);
      ctx.stroke();
    } else if (chapter === 2 && depth > 0.74) {
      ctx.lineWidth = 0.72 * unit;
      ctx.arc(px, py, size * 1.45, 0, tau);
      ctx.stroke();
      ctx.fillRect(px - size, py - size, size, size * 0.6);
    } else {
      ctx.arc(px, py, size, 0, tau);
      ctx.fill();
    }
    if (chapter === 4) {
      const length = wave(t * 2.4 + i) ** 14 * size * 4;
      ctx.fillRect(px - length, py - 0.4, length * 2, 0.8);
      ctx.fillRect(px - 0.4, py - length, 0.8, length * 2);
    }
    if (depth > 0.68) {
      ctx.globalAlpha = opacity * 0.14;
      ctx.beginPath();
      ctx.arc(px, py, size * 2.4, 0, tau);
      ctx.fill();
    }
  }
}

export default function Atmosphere({ chapter, className = '', board = false }) {
  const ref = useRef(null);
  const light = useLightEffects();
  useEffect(() => {
    if (light) return;
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = true,
      frame = 0,
      previous = 0,
      elapsed = 0;
    function draw(now) {
      frame = requestAnimationFrame(draw);
      if (now - previous < 40) return;
      elapsed += Math.min(0.1, (now - previous) / 1000);
      previous = now;
      paint(ctx, chapter, elapsed, board);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (document.hidden || !visible) return;
      if (reduce.matches) {
        paint(ctx, chapter, 0, board);
        return;
      }
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    }
    const size = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const scale = Math.min(480 / width, 740 / height, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      sync();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(canvas);
    size.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    reduce.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      size.disconnect();
      document.removeEventListener('visibilitychange', sync);
      reduce.removeEventListener('change', sync);
    };
  }, [chapter, board, light]);
  if (light) return null;
  return (
    <canvas
      ref={ref}
      className={'chapterAir ' + className}
      data-chapter={chapter + 1}
      aria-hidden="true"
    />
  );
}
