import React from 'react';
import skull from './skull.png';

import './reset.css';

// In tick coordinates the hub is y=0. Keep branches inside the adjacent spokes.
const seam =
  'M0 -332 L2 -311 -1 -304 1 -280 -2 -269 1 -254 0 -226 2 -219 -1 -189 1 -166 -1 -158 1 -136 0 -109 1 -98 0 -52';
// Regenerate only between pulses, while every branch is fully transparent.
function branch(start, side) {
  const length = -start * (0.07 + Math.random() * 0.037);
  const x = side * length;
  const y = start + length * (0.6 + Math.random() * 0.5);
  const fork = 0.32 + Math.random() * 0.22;
  const mid = [x * fork, start + (y - start) * 0.32];
  return (
    'M0 ' +
    start +
    ' L' +
    mid +
    ' ' +
    [x * 0.62, y - length * 0.15] +
    ' ' +
    [x, y] +
    ' M' +
    mid +
    ' L' +
    [x * 0.7, mid[1] - length * 0.15] +
    ' ' +
    [x * 0.91, mid[1] - length * 0.06]
  );
}

function Veins() {
  const group = React.useRef(null);
  React.useLayoutEffect(() => {
    const node = group.current;
    const draw = () => {
      const side = Math.random() < 0.5 ? 1 : -1;
      for (const [i, path] of Array.from(node.children).entries()) {
        path.setAttribute('d', branch(-305 + i * 50 + Math.random() * 24, i % 2 ? side : -side));
      }
    };
    draw();
    node.addEventListener('animationiteration', draw);
    return () => node.removeEventListener('animationiteration', draw);
  }, []);
  return (
    <g ref={group} className="scarVeins" stroke="#ed2930" opacity="0">
      {[0, 1, 2].map((i) => (
        <path key={i} pathLength="1" strokeDasharray="1" strokeWidth={2.3 - i * 0.35} />
      ))}
    </g>
  );
}

// Correct the dial's vertical compression before rotating the sprite. This
// keeps the face the same size as zero, with the jaw pointing at the hub.
function useSkullAngle(angle) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    const align = () => {
      const m = node.parentNode.getScreenCTM();
      if (!m || !m.d) return;
      const ratio = Math.hypot(m.b, m.d) / Math.hypot(m.a, m.c);
      const heading = (Math.atan2(-m.c, m.d) * 180) / Math.PI;
      node.setAttribute(
        'transform',
        'translate(0 -334) rotate(' +
          -angle +
          ') scale(1 ' +
          1 / ratio +
          ') rotate(' +
          heading +
          ') scale(1 ' +
          ratio * 1.23 +
          ')',
      );
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(node.ownerSVGElement);
    return () => observer.disconnect();
  }, [angle]);
  return ref;
}

const outline = 'M3 37 Q-1 4 37 1 Q74 2 71 38 L68 54 56 61 50 78 42 77 38 84 32 78 22 79 17 60 6 55Z';
export function ResetTick({ value, angle, near }) {
  const face = useSkullAngle(angle);
  const id = React.useId();

  return (
    <g
      data-reset={value}
      className={'scarTick' + (near ? ' awake' : '')}
      style={{ '--period': (value < 0 ? 5.6 : value > 0 ? 6.6 : 4.7) + 's' }}
      transform={'rotate(' + angle + ')'}
    >
      <g className="scarLine" fill="none" strokeLinecap="round">
        <path d={seam} stroke="#150006" strokeWidth="10" />
        <path d={seam} stroke="#b40015" strokeWidth="7" opacity=".37" />
        <Veins />
        <path d={seam} stroke="#ec1721" strokeWidth="2.8" />
        <path
          d={seam}
          className="bloodPulse"
          pathLength="100"
          strokeDasharray="15 110"
          strokeWidth="4"
          stroke="#ff6851"
        />
        <path d={seam} className="biteTrace" opacity="0" pathLength="100" strokeWidth="8" stroke="#ff3828" />
      </g>
      <g ref={face} className="skullFace">
        <g className="bone">
          <g className="ashBreath" opacity="0">
            <path
              d="M-13 9 Q-28 -5 -20 -12 T-27 -29 Q-23 -16 -26 -9 T-13 9 M12 8 Q22 -4 17 -17 T23 -32 Q18 -20 23 -9 T12 8"
              fill="#160710"
              stroke="#9d2833"
              strokeWidth="1"
            />
          </g>
          <ellipse rx="25" ry="23" fill="url(#heat)" className="breath" />
          <g transform="scale(.59) translate(-37 -41)">
            <clipPath id={id}>
              <path d={outline} />
            </clipPath>
            <image href={skull} width="74" height="87" clipPath={'url(#' + id + ')'} />
          </g>
          {[-1, 1].map((s) => (
            <g key={s} transform={'translate(' + s * 7 + ' 2)'} className="sockets">
              <circle r="7" fill="url(#heat)" />
              <circle r="1.8" fill="#ff9971" />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
}
