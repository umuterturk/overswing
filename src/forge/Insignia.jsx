import React from 'react';

// One 3×3 atlas for navigation. Relics and abilities retain their own game art.
const symbols = [
  'heroes',
  'trials',
  'codex',
  'market',
  'lock',
  'exit',
  'chapters',
  'pause',
  'music',
];

export default function Insignia({ kind }) {
  const i = symbols.indexOf(kind);
  if (i < 0) throw new Error('Unknown navigation icon: ' + kind);
  return (
    <i
      aria-hidden="true"
      className="insignia"
      data-symbol={kind}
      style={{ backgroundPosition: (i % 3) * 50 + '% ' + Math.floor(i / 3) * 50 + '%' }}
    />
  );
}
