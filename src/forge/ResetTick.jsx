import React from 'react';
import skull from './skull.png';
import horned from './horned.png';
import './reset.css';

// In tick coordinates the hub is y=0. Keep branches inside the adjacent spokes.
const seam =
  'M0 -332 L2 -311 -1 -304 1 -280 -2 -269 1 -254 0 -226 2 -219 -1 -189 1 -166 -1 -158 1 -136 0 -109 1 -98 0 -52';
const veins =
  'M0 -311l-12 11 -3 11 -18 14 M-12 -300l-13 2 -10 8 M1 -304l17 9 7 14 14 6 M18 -295l10 -2 11 5 M0 -269l-8 11 1 9 -6 7 M0 -226l8 10 -2 7 5 8 M0 -158l-4 8 2 6';
// Outlines of the two sprites cut from the approved dial painting.
const outlines = [
  'M3 37 Q-1 4 37 1 Q74 2 71 38 L68 54 56 61 50 78 42 77 38 84 32 78 22 79 17 60 6 55Z',
  'M36 39 Q28 17 18 32 Q14 43 28 43 Q30 55 15 52 C-16 38 14 -20 49 16 Q65 6 82 13 C112 -21 149 27 119 43 Q101 51 102 34 Q117 31 109 21 Q99 17 95 33 L99 55 87 63 82 81 73 81 70 88 60 82 54 84 48 65 40 62Z',
];
export function ResetTick({ value, angle, near }) {
  const boss = value !== 0;
  const id = React.useId();
  const scale = boss ? 0.53 : 0.59;
  return (
    <g
      data-reset={value}
      className={'scarTick' + (near ? ' awake' : '')}
      style={{ '--period': (value < 0 ? 5.6 : boss ? 6.6 : 4.7) + 's' }}
      transform={'rotate(' + angle + ')'}
    >
      <g className="scarLine" fill="none" strokeLinecap="round">
        <path d={seam} stroke="#150006" strokeWidth="10" />
        <path d={seam} stroke="#b40015" strokeWidth="7" opacity=".37" />
        <path d={veins} stroke="#c71823" strokeWidth="1.65" />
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
      <g transform={'translate(0 -334) rotate(' + -angle + ') scale(1 1.23)'}>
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
          <g transform={'scale(' + scale + ') translate(' + (boss ? '-67 -45' : '-37 -41') + ')'}>
            <clipPath id={id}>
              <path d={outlines[+boss]} />
            </clipPath>
            <image
              href={boss ? horned : skull}
              width={boss ? 132 : 74}
              height={boss ? 94 : 87}
              clipPath={'url(#' + id + ')'}
            />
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
