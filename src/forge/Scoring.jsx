import {useLightEffects} from './visualEffects.js';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { reduced } from './Effects.jsx';
import GoldAmount from '../external/GoldCoin.jsx';
import { countFrame } from './lesson.js';

// Keep the authoritative value for input, announcements and banking. Only
// this leaf redraws while the numbers roll, even during rapid successive taps.
export function Score({
  value,
  delay = 0,
  emphasis = false,
  children,
  gold = false,
  prefix = '',
  format = false,
  countdown = false,
}) {
  const light = useLightEffects();
  const [display, setDisplay] = useState(value);
  const shown = useRef(value);
  const box = useRef(null);
  const timing = useRef({ delay, emphasis });
  timing.current = { delay, emphasis };
  useLayoutEffect(() => {
    const from = shown.current;
    const update = (n) => {
      shown.current = n;
      setDisplay(n);
    };
    if ((countdown ? value >= from : value <= from) || light || reduced() || !box.current.animate) {
      update(value);
      return;
    }
    const { delay, emphasis } = timing.current;
    const duration = emphasis ? 390 : 285;
    const start = performance.now() + delay;
    const glow = box.current.animate(
      [
        { transform: 'scale(1)', filter: 'brightness(1)' },
        {
          offset: 0.45,
          transform: emphasis ? 'scale(1.105)' : 'scale(1.045)',
          filter: 'brightness(1.45)',
          color: '#fff6a2',
          borderColor: '#ffdc65',
          boxShadow: emphasis ? '0 0 3cqw #ff8000, inset 0 0 2cqw #ff9300' : '0 0 1cqw #fa7517',
        },
        { transform: 'scale(1)', filter: 'brightness(1)' },
      ],
      { duration: duration + 150, delay, easing: 'ease-in-out' },
    );
    let frame;
    const tick = (now) => {
      const t = (now - start) / duration;
      const n = countFrame(from, value, t);
      if (n !== shown.current) update(n);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      glow.cancel();
    };
  }, [value, light]);
  return (
    <span ref={box} className={!gold && value > 999 ? 'long' : ''}>
      {children}
      {gold ? (
        <GoldAmount value={display} prefix={prefix} />
      ) : format ? (
        display.toLocaleString('en-US')
      ) : (
        display
      )}
    </span>
  );
}
