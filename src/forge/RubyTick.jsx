import React from 'react';
import './ruby.css';

// Local coordinates follow the tick, with the point aimed at the pivot.
const cracks = 'M-16 3L-37 12 -42 26 -62 38 -68 52 M-42 26L-36 38 -40 48 M-37 12L-51 7 -58 13 M-10 19L-18 40 -13 47 -24 66 M-18 40L-28 45 M16 0L33 8 46 4 60 15 M33 8L40 23 56 28 62 41 M40 23L30 32 34 44 24 61 M34 44L47 52';
const frame = 'M0 -43Q7 -25 31 -7Q14 7 0 57Q-14 7 -31 -7Q-7 -25 0 -43Z';

export function RubyTick({value,angle}) {
  return <g transform={'rotate('+angle+') translate(0 -311)'}>
    <ellipse rx="73" ry="96" fill="url(#heat)" className="rubyGlow"/>
    <path d={cracks} stroke="#4c1106" strokeWidth="4" fill="none"/>
    <path d={cracks} stroke="#ff712a" strokeWidth="1.35" fill="none"/>
    <g className="resetTick" data-ruby={value}>
      <path d={frame} fill="url(#brass)" stroke="#361005" strokeWidth="6"/>
      <path d={frame} fill="url(#brass)" stroke="#ffdf8b" strokeWidth="1.6"/>
      <path d="M-30 -7L0 -36 -21 -6 0 55Q-14 7 -30 -7" fill="#783109"/>
      <path d="M0 -36L29 -7 21 -6Z" fill="#fff3ae"/>
      <path d="M0 -31L23 -6 0 43 -23 -6Z" fill="#300306" stroke="#9a460c" strokeWidth="3"/>
      <path d="M0 -25L18 -6 0 35 -18 -6Z" fill="#c50013"/>
      <path d="M0 -25L-18 -6 -5 0Z" fill="#ff5241"/>
      <path d="M0 -25L18 -6 6 -1 -5 0Z" fill="#630012"/>
      <path d="M-18 -6L-5 0 0 35Z" fill="#790008"/>
      <path d="M18 -6L6 -1 0 35Z" fill="#ff461c"/>
      <path d="M-5 0L6 -1 0 35Z" fill="#ff0014"/>
      <path d="M-16 -6L-1 -24 -10 -6Z" fill="#ffb09b"/>
      <path d="M6 -19L-3 -3 3 1 -2 22 0 2 -6 -2Z" fill="#fff9c1"/>
      <path d="M-8 -14L-5 -8 1 -7 -5 -6 -8 2 -9 -5 -15 -7 -10 -8Z" fill="#fff"/>
    </g>
    <g className="rubyStrike" opacity="0">
      <ellipse rx="74" ry="90" fill="url(#heat)"/>
      <path d={cracks} stroke="#ffeca3" strokeWidth="3" fill="none"/>
      <path d="M4 -26L-6 -3 4 3 -2 36" stroke="#fff" strokeWidth="4" fill="none"/>
    </g>
    {[-45,31,-28,54].map((x,i)=>
      <circle key={x} className="rubyEmber" cx={x} cy={30+i*6} r={i%2?2:3}
        fill={i%2?'#fff9ac':'#ff762f'} style={{animationDelay:-(i*0.71+(value < 0 ? .36 : 0))+'s'}}/>)}
  </g>;
}
