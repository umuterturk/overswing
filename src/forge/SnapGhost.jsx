import React from 'react';

// The projection lives in the same scaled dial as the needle. Sparks leave
// the tip in dial space, then fall independently of the arm's recoil.
function SnapBurst({at, side}) {
  return <g transform={`translate(${at}) scale(${side} 1)`}>
    <g className="snapFlash">
      <circle r="88" fill="url(#heat)"/>
      <circle r="45" fill="url(#brassGlint)"/>
      <path d="M-108 -6L-19 -12L-42 -54L-6 -22L5 -86L13 -16L57 -33L25 0L62 15L8 9L-32 26L-17 6Z"
        fill="#fff2b9"/>
    </g>
    {Array.from({length:16}, (_,i) => {
      const dx = (i * 47 % 174) - 97;
      const dy = -(42 + (i * 37 % 114));
      return <path key={i} className="snapSpark"
        d={`M0 0l${dx/8} ${dy/8}`} stroke={i%3 ? '#ff9e3e' : '#fff6b0'}
        strokeWidth={i%3 + 2} strokeLinecap="round"
        style={{'--dx':dx+'px', '--dy':dy+'px'}}/>;
    })}
  </g>;
}

export function SnapGhost({example:{from, to, card, limit}, angle, point}) {
  const side = Math.sign(limit);
  const start = angle(from);
  // A wall can close in behind the current position. Never wind the
  // preview backwards to reach a limit the live needle already passed.
  const edge = side * Math.max(side * start, Math.abs(angle(limit)));
  // Past the last engraved tick the dial has only a sliver of rim left.
  // Keep the tip above the bezel. The example strip shows the full result.
  const end = side * Math.min(87, Math.abs(angle(to)));
  const at = point(end, 306);
  return <g className="snapGhost" pointerEvents="none"
    data-card={card} data-from={from} data-to={to} data-limit={limit}
    style={{
      '--from':start+'deg', '--edge':edge+'deg', '--end':end+'deg',
      '--recoil':(end - side * 5)+'deg',
    }}>
    <path className="snapSweep" d={`M${point(start, 283)} A283 283 0 0 ${Number(to > from)} ${point(end, 283)}`}
      fill="none" stroke="#fff1b3" strokeWidth="5" strokeLinecap="round" strokeDasharray="7 13"/>
    <g className="snapGhostArm">
      <path d="M-17 -32L-7 -302H7L17 -32Z" fill="#ffe5a8" fillOpacity=".34" stroke="#fff4cd" strokeWidth="4"/>
      <path d="M0 -45V-294" fill="none" stroke="#fffdeb" strokeWidth="3" strokeDasharray="16 9"/>
      <g transform="translate(0 -306)">
        <circle r="59" fill="url(#brassGlint)"/>
        <path d="M0 24Q-44 10 0 -47Q44 10 0 24Z" fill="#ffc762" stroke="#ffffec" strokeWidth="4"/>
        <path d="M0 17Q-23 6 1 -24Q23 6 0 17Z" fill="#fff"/>
      </g>
    </g>
    <SnapBurst at={at} side={side}/>
    {Array.from({length:9}, (_,i) => {
      const [cx,cy] = point(end, 76+i*25);
      return <circle key={i} className="snapCinder" cx={cx} cy={cy} r={2+i%3}
        fill={i%2 ? '#fff5a7' : '#ff8924'}
        style={{'--dx':side*(i*17%36-14)+'px', '--dy':-(30+i*29%54)+'px'}}/>;
    })}
  </g>;
}
