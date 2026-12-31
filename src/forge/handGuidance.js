import {signed} from '../external/engines.js';
import {forecast} from '../external/overswingCurses.js';
import {mirrorAutoDirection, royalRank} from '../external/overswingRoyals.js';

// Card borders, the first warning and the escape hint must agree. The Queen
// auto-steers to the safe side if only one direction is playable.
export function forecastHand(deal, view, legal, shielded = false) {
  const playable = new Set(legal.filter(a => a.type === 'steer').map(a => a.index));
  return deal.hand.map((id, index) => {
    const mirror = royalRank(id) === 'Q';
    const value = mirror ? 12 * (mirrorAutoDirection(deal.S, view.right, id, view) ?? 1) : signed(id);
    const path = forecast(view, deal.S, value);
    const enabled = playable.has(index);
    return {...path, value, mirror, enabled, danger: enabled && path.snap && !shielded};
  });
}

// Use legal moves, including either direction of the Queen. A blind Flip
// is a chance to escape, never a promise. Only the Scout exposes its value.
export function handGuidance(deal, view, legal, hand) {
  const safeCard = hand.some(card => card.enabled && !card.danger);
  const canFlip = legal.some(a => a.type === 'flip');
  const tryFlip = canFlip && (deal.scoutNext == null ||
    !forecast(view, deal.S, signed(deal.scoutNext)).snap);
  if (!safeCard) {
    const canBank = legal.some(a => a.type === 'bank');
    if (tryFlip) return canBank ? 'BANK OR FLIP' : 'TRY FLIP';
    if (canBank) return 'BANK NOW';
    if (hand.some(card => card.danger)) return 'ALL CARDS SNAP';
    return canFlip ? 'FLIP WILL SNAP' : null;
  }
  if (deal.S === view.left || deal.S === view.right) return '» AT THE LIMIT «';
  if (!deal.plays) return tryFlip ? 'PLAY A CARD OR FLIP' : 'PLAY YOUR HAND';
  return null;
}
