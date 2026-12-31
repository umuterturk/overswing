import {useEffect, useRef, useState} from 'react';
import {reduced, useArrival} from './Effects.jsx';
import {journeyCanUseWild, burnUsed, starterOptions} from '../external/overswingJourney.js';

// OverswingPlay mounts once per gate. Snapshot eligibility so saving the
// milestone cannot interrupt the landing animation or replay it on a retry.
export function useAbilityArrival(run, intro, sound, suggestBurn, busy) {
  const [id] = useState(() => {
    if (!intro || run?.mode !== 'campaign' || run.opening || run.encounterIndex !== 0 ||
        run.phase !== 'playing' || run.levelNumber !== intro.frontier) return null;
    // Players already past the old Deck lesson see the new tool once,
    // at a gate with no competing tactic introduction.
    const next = starterOptions(run.levelNumber)[0] ||
      (run.levelNumber === 2 || intro.seen?.includes('button:deck') ? 'burn' : null);
    if (!next || intro.seen?.includes('button:' + next)) return null;
    if (next === 'burn' ? burnUsed(run) : run.wildUsedIds.includes(next)) return null;
    return next;
  });
  const [welcomeHero]=useState(()=>id==='burn'&&run.heroId==='warden'&&
    !intro.seen?.includes('hero:arrival')&&run.encounter.engineState.deal.plays===0);
  // A late first Royal and a tactic can arrive together. Give each its own impact.
  const [firstSummon] = useState(() => intro && run?.mode === 'campaign' &&
    run.phase === 'playing' && !run.opening && run.encounterIndex === 0 &&
    run.equippedRoyals?.length > 0 && !run.encounter.engineState.deal.summonedRoyals?.length &&
    !intro.seen?.includes('button:summon'));
  const summon = useButtonLanding(firstSummon ? 'summon' : null, intro, sound, busy);
  const pending = firstSummon && summon.stage !== 'done';
  const ability = useButtonLanding(id, intro, sound, busy || pending, welcomeHero);
  const {stage} = ability;
  const [dismissed, dismiss] = useState(false);
  const deal = run?.encounter.engineState.deal;
  // A finger should never nudge a player to spend on their opening hand.
  const useful = id === 'burn' ? suggestBurn :
    id && journeyCanUseWild(run, id) && (id !== 'shield' || deal.pot.length > 0);
  const cue = stage === 'done' && !busy && !dismissed && useful ? id : null;
  useEffect(() => {
    if (!cue) return;
    const timer = setTimeout(() => dismiss(true), 3600);
    return () => clearTimeout(timer);
  }, [cue]);
  return {
    pending: pending || stage !== 'done',
    lesson: pending ? summon.lesson : ability.lesson, cue, welcomeHero,
    showSummon: summon.stage !== 'waiting',
    summonArriving: !!summon.lesson,
    visible: key => key !== id || stage !== 'waiting',
    arriving: key => key === id && !!ability.lesson,
    dismiss: key => { if (id === key) dismiss(true); },
  };
}

function useButtonLanding(id, intro, sound, busy, welcomeHero = false) {
  const [entered, enter] = useState(false);
  const [seen, markSeen] = useState(false);
  useEffect(() => {
    if (!id || entered || busy) return;
    const timer = setTimeout(() => enter(true), reduced() ? 0 : welcomeHero ? 1250 : 450);
    return () => clearTimeout(timer);
  }, [id, entered, busy, welcomeHero]);
  const audio = useRef(sound);
  audio.current = sound;
  const stage = useArrival(entered, sound);
  useEffect(() => {
    if (entered && id === 'burn') audio.current?.play({type:'discovery',id:'burn'});
  }, [entered, id]);
  if (!id || seen) return {stage:'done'};
  if (!entered) return {stage:'waiting'};
  const advance = () => {
    markSeen(true);
    if (welcomeHero) intro.remember('hero:arrival');
    intro.remember('button:' + id);
  };
  return {stage:'active', lesson:{id, stage, advance}};
}
