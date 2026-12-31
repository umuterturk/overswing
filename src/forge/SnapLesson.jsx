import React, {useEffect, useState} from 'react';
import {Links} from './CurseArt.jsx';
import {reduced} from './Effects.jsx';
import {LessonPause} from './Lesson.jsx';
import {label, suit} from '../external/engines.js';
import {sayDirection} from './direction.js';
import {snapRule} from './handGuidance.js';
import './snapLesson.css';

// Keep the center arrow and both rank indices legible, even in an eight-card hand.
export function SnapFracture() {
  return <svg className="snapFracture" aria-hidden="true" viewBox="0 0 100 160" preserveAspectRatio="none">
    <path d="M88 0L79 12L74 13L78 20L70 27L73 33L65 47L76 34L75 28L85 21L82 14L99 0Z
      M74 31L63 25L61 19L62 27L74 34ZM80 20L89 24L92 38L94 23L82 17Z
      M0 154L15 143L11 134L19 129L20 117L34 104L24 118L25 132L18 137L22 148L10 160Z
      M24 126L31 122L39 126L31 119ZM15 137L7 132L0 119L4 134L17 140Z"/>
    <path className="hotSeam" pathLength="1" d="M94 0L78 14L81 20L72 28L74 34L66 46
      M4 158L18 146L14 135L22 130L22 118L34 104"/>
  </svg>;
}

function BrokenChain() {
  return <svg className="snapChain" aria-hidden="true" viewBox="-120 -20 240 40">
    {[-1,1].map(side => <g key={side} transform={'scale('+side+' 1)'}>
      <g className="snapHalf">
        <g transform="translate(26 0)"><Links count={10}/></g>
        <path d="M8 -6H16A6 6 0 0 1 16 6H6" fill="none" stroke="url(#brass)" strokeWidth="4"/>
        <path d="M7 -6H11M5 6H9" stroke="#ff7132" strokeWidth="4"/>
      </g>
      <path className="snapSparks" d="M6 -7L18 -20L9 -6ZM10 1L29 -1L10 3ZM4 6L14 20L7 8Z" fill="#ffbf55"/>
    </g>)}
    <path className="snapBolt" d="M3 -15L-6 2H0L-3 15L7 -3H1Z" fill="#ffe9a0" stroke="#ff7526" strokeWidth="1"/>
  </svg>;
}

// Use the three existing brass panels above the hand. The arrows follow
// the projected move, even when a Royal would cross to the opposite side.
export function SnapRoute({example:{from, card, to}}) {
  return <div className="snapRoute" data-left={to < from || undefined} aria-hidden="true">
    <span>{sayDirection(from)}</span>
    <span><b data-red={suit(card) < 2 || undefined}>{label(card)}</b></span>
    <span>{sayDirection(to)}</span>
  </div>;
}

export function SnapLesson({example, view, advance, inFlight}) {
  // Capture input as soon as the hand changes. A second rapid tap during
  // the previous card's flight must not silently acknowledge the lesson.
  const [ready, setReady] = useState(reduced);
  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), 550);
    return () => clearTimeout(timer);
  }, [ready]);
  const {from, card, to} = example;
  return <LessonPause id="snap" stage={ready && !inFlight ? 'done' : 'land'} advance={advance}
    heading={<><BrokenChain/><strong>SNAP RISK</strong></>}
    message={snapRule(view)}>
    <span className="os8-flip-a11y">Playing {label(card)} would move the pin from {sayDirection(from)} to {sayDirection(to)}.</span>
  </LessonPause>;
}
