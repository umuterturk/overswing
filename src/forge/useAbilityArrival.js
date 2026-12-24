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
  const [welcomeHero]=useState(()=>id==='deck'&&run.heroId==='warden'&&
    !intro.seen?.includes('hero:arrival')&&run.encounter.engineState.deal.plays===0);
  // A late first Royal and a tactic can arrive together. Give each its own impact.
  const [firstSummon] = useState(() => intro && run?.mode === 'campaign' &&
    run.phase === 'playing' && !run.opening && run.encounterIndex === 0 &&
    run.equippedRoyals?.length > 0 && !run.encounter.engineState.deal.summonedRoyals?.length &&
    !intro.seen?.includes('button:summon'));
  const summon = useButtonLanding(firstSummon ? 'summon' : null, intro, sound, busy);
  const pending = firstSummon && summon !== 'done';
  const stage = useButtonLanding(id, intro, sound, busy || pending, welcomeHero);
  const [dismissed, dismiss] = useState(false);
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
    stage: pending ? summon : stage, cue, welcomeHero,
    showSummon: summon !== 'waiting',
    summonArriving: summon === 'zoom' || summon === 'land',
    visible: key => key !== id || stage !== 'waiting',
    arriving: key => key === id && (stage === 'zoom' || stage === 'land'),
    dismiss: key => { if (id === key) dismiss(true); },
  };
}

function useButtonLanding(id, intro, sound, busy, welcomeHero = false) {
  const [entered, enter] = useState(false);
  const saved = useRef(false);
  const [instant] = useState(reduced);
  useEffect(() => {
    if (!id || entered || instant || busy) return;
    const timer = setTimeout(() => enter(true), welcomeHero ? 1250 : 450);
    return () => clearTimeout(timer);
  }, [id, entered, instant, busy,welcomeHero]);
  const arrival = useArrival(entered, sound);
  const stage = !id ? '' : instant || (entered && reduced()) ? 'done' : arrival || 'waiting';
  useEffect(() => {
    if (stage !== 'done' || saved.current) return;
    saved.current = true;
    if(welcomeHero)intro.remember('hero:arrival');
    intro.remember('button:' + id);
  }, [stage, intro, id, welcomeHero]);
  return stage;
}
