import {useLightEffects} from '../forge/visualEffects.js';
import React, {useEffect, useId, useRef, useState} from 'react';
import OverswingSoundControls from '../external/OverswingSoundControls.jsx';
import {available} from '../studio/catalog.js';
import ThreeCrowns from './ThreeCrowns.jsx';
import {crownBest, crownOfDay} from './threeCrowns.js';
import {lightTrials} from './trialLights.js';
import './trials.css';

const format = n => n == null ? '—' : n.toLocaleString('en-US');

// Keep the puzzle deal and the score on the same UTC day, even after a phone wakes.
function useTrialDay() {
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    let timer;
    function sync() {
      const now = Date.now();
      setTime(now);
      clearTimeout(timer);
      timer = setTimeout(sync, 86400000 - now % 86400000);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return time;
}

function GoldMark({shield = false}) {
  const id = useId();
  const gold = 'url(#'+id+')';
  return <svg aria-hidden="true" className="trialGold" viewBox="0 0 48 48">
    <defs>
      <linearGradient id={id}>
        <stop stopColor="#b3550a"/><stop offset=".16" stopColor="#ffcb41"/>
        <stop offset=".33" stopColor="#fff6b4"/><stop offset=".55" stopColor="#ffb21d"/>
        <stop offset=".82" stopColor="#aa4305"/><stop offset="1" stopColor="#ffe493"/>
      </linearGradient>
    </defs>
    {shield ? <>
      <path fill="#33170a" stroke={gold} strokeWidth="2" d="M24 2Q31 7 43 8Q43 36 24 46Q5 36 5 8Q17 7 24 2Z"/>
      <path fill="#170d09" stroke="#a75b18" d="M24 6Q30 10 39 11Q38 33 24 41Q10 33 9 11Q18 10 24 6Z"/>
      {[28,24,20].map(y => <g key={y} fill={gold} stroke="#652300">
        <path d={'M13 '+y+'v3a11 4 0 0 0 22 0v-3'}/>
        <ellipse cx="24" cy={y} rx="11" ry="4.3"/>
      </g>)}
    </> : <>
      <path d="M12 10C-4 3 4 24 17 25M36 10C52 3 44 24 31 25"
        fill="none" stroke={gold} strokeWidth="3.4"/>
      <path fill={gold} stroke="#ad5614" d="M10 5H38Q37 25 27 29Q24 37 34 38V42H14V38Q24 37 21 29Q11 25 10 5Z"/>
      <ellipse cx="24" cy="5" rx="14" ry="2" fill="#a04b09" stroke="#ffdf72" strokeWidth="1.6"/>
      <path d="M14 10Q15 20 20 23M16 39H32" fill="none" stroke="#fff2ab" strokeWidth="2"/>
      <path fill="#793600" d="M13 43H35V45H13Z"/>
    </>}
  </svg>;
}

function Mode({mode, category, title, record, children, onClick}) {
  return <button className={'trialMode '+mode} type="button" onClick={onClick}>
    <span className="trialArt" data-mode={mode} aria-hidden="true"/>
    <span className="trialCopy">
      <span className="trialCategory">{category}<i className="trialRule" aria-hidden="true"/></span>
      <b>{title}</b>
      <span className="trialBrief">{children}</span>
    </span>
    <span className="trialRecord"><GoldMark/>{record}</span>
    <span className="trialArrow" aria-hidden="true"/>
  </button>;
}

function TrialMenu({profile, frontier, onPuzzle, onStart, onClose, sound}) {
  const menu = useRef(null);
  const time = useTrialDay();
  const deal = crownOfDay(time);
  const crown = crownBest(deal);
  const daily = profile.dailyBest?.date === new Date(time).toISOString().slice(0,10)
    ? profile.dailyBest.score : null;
  const gates = profile.endlessGates;
  const {endless} = available(frontier);
  const light = useLightEffects();
  useEffect(() => {
    if (!light) return lightTrials(menu.current);
  }, [endless, light]);

  return <main className="forge hall trials" ref={menu}>
    <div className="hallTitle">
      <button type="button" aria-label="Back to map" onClick={onClose}>
        <span className="trialArrow" aria-hidden="true"/>
      </button>
      <h1>TRIALS</h1>
      <i className="trialRule" aria-hidden="true"/>
      <OverswingSoundControls sound={sound}/>
    </div>
    <div className="trialModes" data-count={endless ? 3 : 2}>
      <Mode mode="crownTrial" category="PUZZLE" title="THREE CROWNS" onClick={onPuzzle}
        record={'Deal '+['I','II','III'][deal]+'  ·  Best '+format(crown || null)}>
        Up to three moves.<br/>One chance to Bank.
      </Mode>
      <div className="hallTrials">
        <Mode mode="daily" category="SCORE ATTACK" title="DAILY TRIAL" onClick={() => onStart('daily')}
          record={'Today’s best '+format(daily)}>
          Three gates as the Warden.<br/>Same deal for everyone.
        </Mode>
        {endless && <Mode mode="endless" category="SURVIVAL" title="ENDLESS" onClick={() => onStart('endless')}
          record={'Best '+format(gates || 0)+(gates === 1 ? ' gate' : ' gates')}>
          Carry six relics through<br/>ever harder waves.
        </Mode>}
      </div>
    </div>
    <footer className="trialSafety"><GoldMark shield/>Your campaign gold is safe.</footer>
  </main>;
}

export default function Trials({temporary, ...props}) {
  const [puzzle, setPuzzle] = useState(false);
  return puzzle
    ? <ThreeCrowns sound={props.sound} temporary={temporary} onClose={() => setPuzzle(false)}/>
    : <TrialMenu {...props} onPuzzle={() => setPuzzle(true)}/>;
}
