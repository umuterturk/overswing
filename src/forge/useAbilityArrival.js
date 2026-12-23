import {useEffect, useRef, useState} from 'react';
import {reduced, useArrival} from './Effects.jsx';
import {journeyCanUseWild, journeyGoldBalance, starterOptions} from '../external/overswingJourney.js';

// OverswingPlay mounts once per gate. Snapshot eligibility so saving the
// milestone cannot interrupt the landing animation or replay it on a retry.
export function useAbilityArrival(run, intro, sound, offer, busy) {
  const [id] = useState(() => {
    if (!intro || run?.mode !== 'campaign' || run.opening || run.encounterIndex !== 0 ||
        run.phase !== 'playing' || run.levelNumber !== intro.frontier) return null;
    const next = run.levelNumber === 2 ? 'deck' : starterOptions(run.levelNumber)[0];
    if (!next || intro.seen?.includes('button:' + next)) return null;
    if (next === 'deck' ? run.revealPurchaseCount : run.wildUsedIds.includes(next)) return null;
    return next;
  });
  const [entered, enter] = useState(false);
  const [dismissed, dismiss] = useState(false);
  const saved = useRef(false);
  const [instant] = useState(reduced);
  useEffect(() => {
    if (!id || entered || instant || busy) return;
    const timer = setTimeout(() => enter(true), 450);
    return () => clearTimeout(timer);
  }, [id, entered, instant, busy]);
  const arrival = useArrival(entered, sound);
  const stage = !id ? '' : instant || (entered && reduced()) ? 'done' : arrival || 'waiting';
  useEffect(() => {
    if (stage !== 'done' || saved.current) return;
    saved.current = true;
    intro.remember('button:' + id);
  }, [stage, intro, id]);

  const deal = run?.encounter.engineState.deal;
  const useful = id === 'deck' ? offer && journeyGoldBalance(run) >= offer.price :
    id && journeyCanUseWild(run, id) && (id !== 'shield' || deal.pot.length > 0);
  const cue = stage === 'done' && !busy && !dismissed && useful ? id : null;
  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => dismiss(true), 3600);
    return () => clearTimeout(timer);
  }, [cue]);
  return {
    stage, cue,
    visible: key => key !== id || stage !== 'waiting',
    arriving: key => key === id && (stage === 'zoom' || stage === 'land'),
    dismiss: key => { if (id === key) dismiss(true); },
  };
}
