// Movement is signed only in the simulation. Keep text, speech and the
// engraved arrows on the same left / right convention across the board.
export const moveLabel = value => value < 0 ? '←' + -value : value > 0 ? value + '→' : '0';
export const sayDirection = value => value < 0 ? -value + ' left' : value > 0 ? value + ' right' : 'zero';

// Centered at the origin, facing right. Mirroring the same path keeps arrows
// legible on tiny cards and does not depend on the device's symbol font.
export const arrowPath = 'M-20 -5H0L-4 -16L20 0L-4 16L0 5H-20L-16 0Z';
