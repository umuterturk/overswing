import React from 'react';
import {arrowPath} from './direction.js';
import {label, signed, suit} from '../external/engines.js';
import {royalRank} from '../external/overswingRoyals.js';

export const suits = [
  'M8 15C6 12 0 9 0 5C0 0 6 -1 8 4C10 -1 16 0 16 5C16 9 10 12 8 15',
  'M8 0L15 8L8 16L1 8Z',
  'M8 0C6 3 0 6 0 10C0 14 5 15 7 11L5 16H11L9 11C11 15 16 14 16 10C16 6 10 3 8 0',
  'M5 7A4 4 0 1 1 11 7A3.8 3.8 0 1 1 9 12L11 16H5L7 12A3.8 3.8 0 1 1 5 7',
];

// A single coordinate system keeps the indices clear of the value at every size.
export function CardFace({id, compact = false, reversed = false}) {
  const isQueen = royalRank(id) === 'Q';
  const rank = isQueen ? 'Q' : label(id).slice(0, -1);
  const number = signed(id);
  const value = Math.abs(number);
  const side = isQueen ? 0 : Math.sign(reversed ? -number : number);
  const middle = compact ? 40 : 70;
  const wide = value >= 10;
  const arrowSize = isQueen ? .53 : wide ? .81 : 1;
  const arrowX = isQueen ? 33 : wide ? 26 : 19;
  const ink = isQueen ? '#542754' : suit(id) < 2 ? '#ae171c' : '#211b1c';
  // Keep the same upright rank-then-suit order, with a 10-unit right inset.
  const suitX = rank === '10' ? 44 : 32;
  const rightOffset = isQueen ? 59 : 90 - suitX - 22;
  const index = (
    <g>
      <text x="10" y="31" fontSize="29">{rank}</text>
      {!isQueen && <path transform={`translate(${suitX} 11) scale(1.38)`}
        d={suits[suit(id)]}/>}
    </g>
  );
  return (
    <svg className="cardFace" aria-hidden="true" viewBox={compact ? '0 0 100 80' : '0 0 100 140'} fill={ink}>
      {!compact && index}
      {(isQueen ? [-1, 1] : [side]).map(dir => (
        <path key={dir} d={arrowPath} className="moveArrow"
          transform={`translate(${50 + dir * arrowX} ${middle}) scale(${dir * arrowSize} ${arrowSize})`}/>
      ))}
      <text x={50 - side * (wide ? 19 : 23)} y={middle} dy=".34em" textAnchor="middle"
        fontSize={isQueen ? 36 : wide ? 40 : 52}>{value}</text>
      {!compact && <g transform={`translate(${rightOffset} 96)`}>{index}</g>}
    </svg>
  );
}
