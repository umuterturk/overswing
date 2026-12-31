import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import GameIcon from './GameIcon.jsx';
import {reduced, useArrival} from './Effects.jsx';

export const lessonMessages = {
  swing: 'Cross zero. Swing multiplies your pot.',
  draw: 'Tap Flip to draw a card from the deck.',
  factor: 'Safe Flips on the same side build your multiplier.',
  jackpot: 'Crossing zero with Flip boosts Jackpot.',
  burn: 'Remove one card. Your pendulum, pot and multipliers stay put.',
  summon: 'Summon a Royal into an empty slot.',
  shield: 'Shield saves your pot and multipliers on the next snap.',
  shuffle: 'Trade your ordinary cards for a fresh hand.',
  polarity: 'Reverse a card’s direction and play it.',
};

export function DirectionText({black, decision = false}) {
  return <>{black ? 'Black' : 'Red'} {decision ? 'moves ' : 'cards move the pendulum '}<strong>{black ? 'left' : 'right'}.</strong></>;
}

// Keep the deal unchanged during the first tap of each color. Native modality
// absorbs repeat taps. The saved game only advances once the card plays.
export function DirectionCue({black, play, decision = false}) {
  const ref = useRef(null);
  const next = useRef(play);
  useLayoutEffect(() => { next.current = play; });
  useLayoutEffect(() => {
    const modal = ref.current;
    modal.showModal();
    let timer;
    const start = () => {
      clearTimeout(timer);
      if (!document.hidden) timer = setTimeout(() => next.current(), decision ? 850 : 2000);
    };
    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', start);
      modal.close();
    };
  }, []);
  return <dialog ref={ref} className="directionCue" aria-labelledby="directionText"
    onCancel={event => event.preventDefault()}>
    <div id="directionText"><DirectionText black={black} decision={decision}/></div>
  </dialog>;
}

// One board mounts per gate. A restored position keeps its playable state
// without re-staging an impact. Let the return crossing finish before Bank.
export function useOpeningLesson(step, bankReady, firstDeal, covered, sound) {
  const [goal, showGoal] = useState(firstDeal);
  useEffect(() => {
    if (!goal || covered) return;
    const timer = setTimeout(() => showGoal(false), 2000);
    return () => clearTimeout(timer);
  }, [goal, covered]);
  const [seen, setSeen] = useState(() => new Set([step, bankReady && 'bank']));
  const [settled, setSettled] = useState(bankReady);
  const settling = bankReady && !step && !settled && !reduced();
  useEffect(() => {
    if (!settling) return;
    const timer = setTimeout(() => setSettled(true), 750);
    return () => clearTimeout(timer);
  }, [settling]);
  const id = step && step !== 'banked' && !seen.has(step) ? step :
    bankReady && !settling && !seen.has('bank') ? 'bank' : null;
  const stage = useArrival(id, sound);
  return {
    goal, id, stage, settling,
    advance: () => setSeen(previous => new Set([...previous, id])),
  };
}

// A brief burst of rising cinders, followed by the normal impact on the
// helper row. The emblem lives in the modal layer, above the board shade.
function BurnEmblem() {
  return <span className="burnEmblem" aria-hidden="true">
    <span className="burnHalo"/>
    {Array.from({length:24},(_,i)=><i key={i} style={{
      '--drift':((i*29)%47-23)+'cqw','--rise':-(12+(i*17)%25)+'cqw',
      '--delay':(i%6)*56+'ms','--life':(860+i%7*113)+'ms',
    }}/>)}
    <GameIcon kind="burn" className="burnSeal"/>
    <strong>BURN</strong>
  </span>;
}

// Let the full-screen native dialog absorb the tap (including keyboard and
// back-button dismissal). No tap may also play the control underneath it.
export function LessonPause({id, stage, advance, children, heading, message = lessonMessages[id]}) {
  const ref = useRef(null);
  const ready = stage === 'done';
  useLayoutEffect(() => {
    const modal = ref.current;
    modal.showModal();
    return () => modal.close();
  }, []);
  return <dialog className={id === "snap" ? "lessonPause snapLesson" : "lessonPause"} ref={ref} aria-label={id==='burn'?'Burn. '+message+' Burn your last card to refill.':message}
    onCancel={event => {event.preventDefault(); if (ready) advance();}}>
    <button type="button" aria-disabled={!ready} onClick={() => {if (ready) advance();}}>
      {id==='burn'&&<BurnEmblem/>}
      <span className="lessonCaption">
        {heading}{message}
        {id==='burn'&&<span className="burnRule">Burn your last card to refill.</span>}
        {children}
        <small>{ready ? 'TAP ANYWHERE TO CONTINUE' : '\u00a0'}</small>
      </span>
    </button>
  </dialog>;
}

// Reuse the first Jackpot pause. Both lines read the resolved deal, so this
// illustration never changes the payout or dispatches an extra Bank action.
export function JackpotLesson({lesson, factors, equation, multiplier, pot, payout, decision = false}) {
  const copy = useRef(null);
  const [complete, setComplete] = useState(reduced);
  useEffect(() => {
    if (reduced() || !copy.current.animate) { setComplete(true); return; }
    const numeral = copy.current;
    const target = numeral.closest('.board').querySelector('.math > span:nth-child(2)');
    const from = numeral.getBoundingClientRect(), to = target.getBoundingClientRect();
    const x = to.left + to.width / 2 - from.left - from.width / 2;
    const y = to.top + to.height / 2 - from.top - from.height / 2;
    const flight = numeral.animate([
      {opacity: 0, transform: 'none'},
      {opacity: 1, offset: .2},
      {opacity: 1, offset: .82},
      {opacity: 0, transform: 'translate('+x+'px,'+y+'px) scale(1.15)'},
    ], {duration: 350, delay: 1370, easing: 'ease-in-out'});
    const timer = setTimeout(() => setComplete(true), 2200);
    return () => { clearTimeout(timer); flight.cancel(); };
  }, []);
  return <LessonPause {...lesson} stage={complete ? lesson.stage : null}
    message={decision ? "This Flip crossed zero, boosting Swing and Jackpot. Future draws can still snap." : "Your Flip crossed zero. Swing and Jackpot both grew."}>
    <span className={"openingProduct" + (decision ? " decisionProduct" : "")} role="img"
      aria-label={equation+'. Pot '+pot+' times '+multiplier+' equals '+payout+' points to bank.'}>
      <strong>MULTIPLIER</strong>
      {factors.map(([title, n], i) => <span key={title}>{i > 0 && '×'}<b>{n}</b>{decision && <small className="factorName">{title}</small>}</span>)}
      <span>=<b>{multiplier}<i ref={copy} data-value={multiplier} aria-hidden="true"/></b></span>
    </span>
    {decision && <span className="potBreakdown">Pot {pot} × {multiplier} = {payout} points to bank</span>}
  </LessonPause>;
}

// Deal into fixed sockets. Picking the left card must never move the right
// card into its place. The next pair follows the outgoing card's flight.
export function useOpeningDeal(handRef, pair, covered, sound) {
  const audio = useRef(sound);
  audio.current = sound;
  const [settled, settle] = useState(pair === 1 ? 0 : pair);
  const dealing = !!pair && !covered && pair !== settled && !reduced();
  useLayoutEffect(() => {
    if (!dealing) return;
    const timers = [];
    const delay = pair > 1 ? 245 : 0;
    const cards = Array.from(handRef.current.querySelectorAll('button.paper'));
    const motions = cards.map((card, index) => {
      const start = delay + index * 90;
      timers.push(setTimeout(() => audio.current.play({type:'dealCard', index}), start));
      return card.animate([
        {transform:'translate(180%, -25%) rotate(12deg) scale(.87)', opacity:0},
        {opacity:1, offset:.34},
        {transform:'translateY(-3%) rotate(-2deg)', offset:.78},
        {transform:'none', opacity:1},
      ], {duration:325, delay:start, easing:'cubic-bezier(.2,.7,.3,1)', fill:'backwards'});
    });
    timers.push(setTimeout(() => settle(pair), delay + (cards.length - 1) * 90 + 330));
    return () => {
      motions.forEach(motion => motion.cancel());
      timers.forEach(clearTimeout);
    };
  }, [dealing, handRef, pair]);
  return dealing;
}
