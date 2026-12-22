import React, {useState} from 'react';
import {label, overswingMultiplier, overswingPot, suit} from '../external/engines.js';
import {curseView} from '../external/overswingCurses.js';
import {journeyRules} from '../external/overswingJourney.js';
import {LAST_FLAME_RELICS} from '../external/overswingJourneyContent.js';
import {royalRank} from '../external/overswingRoyals.js';
import {Furnace} from '../forge/Forge.jsx';
import GameIcon from '../forge/GameIcon.jsx';
import {CardFace, suits} from '../forge/CardFace.jsx';
import {
  bestCrownLine, crownActions, crownBest, crownOfDay, crownScore, crowns, playCrown, startCrown,
} from './threeCrowns.js';
import './threeCrowns.css';

const numerals = ['I', 'II', 'III'];
const fmt = value => value.toLocaleString('en-US');

export function CrownTrial({onClick}){
  const index = crownOfDay();
  const best = crownBest(index);
  return <button className="crownTrial" onClick={onClick}>
    <GameIcon kind="eternal_crown"/>
    <span>
      <small>TODAY · DEAL {numerals[index]}{best ? ' · BEST ' + fmt(best) : ''}</small>
      <b>THREE CROWNS</b>
    </span>
    <span>›</span>
  </button>;
}

// Reuse the face artwork so dark suits stay legible against the brass controls.
function CardLabel({id}){
  return <span className="crownLabel" aria-label={label(id)}>
    {label(id).slice(0,-1)}
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d={suits[suit(id)]} fill={suit(id)<2 ? '#ff7563' : '#cfdaef'}/></svg>
  </span>;
}

function Charge({index, deal}){
  const id = index === 2 ? 'royal_bloodline' : 'executioners_rhythm';
  const {lineage, crosses, rhythmUsed} = deal.relicState;
  const filled = index === 2 ? lineage.length : rhythmUsed ? 3 : crosses;
  return <div className="crownCharge" data-charged={filled >= 3}>
    <GameIcon kind={id}/>
    <b>{LAST_FLAME_RELICS[id].title}</b>
    <div aria-label={filled + ' of 3'}>
      {[1,2,3].map(n => <i key={n} data-lit={filled >= n}/>)}
    </div>
  </div>;
}

export default function ThreeCrowns({sound,onClose}){
  const [today] = useState(crownOfDay);
  const [history, setHistory] = useState(() => [startCrown(today)]);
  const [records, setRecords] = useState(() => crowns.map((_,i) => crownBest(i)));
  const [hint, setHint] = useState(null);
  const current = history.at(-1);
  const {index, run, moves, result} = current;
  const won = result === 'win';
  const snap = result === 'snap';
  const score = crownScore(current);
  const target = run.encounter.effectiveTarget;
  // BANK clears the dial and the pot. Preserve the last pose behind the receipt.
  const pose = result ? history.at(-2).run : run;
  const d = pose.encounter.engineState.deal;
  const next = d.royalQueue[0];
  const legal = crownActions(current);
  const summon = legal.find(a => a.type === 'summon');
  const bank = legal.find(a => a.type === 'bank');
  const rules = journeyRules(pose);
  const preview = bank && playCrown(current, bank);
  const ready = preview?.result === 'win';
  const reduction = preview && target - preview.run.encounter.effectiveTarget;
  const perfect = won && score === bestCrownLine(history[0]).score;
  const nextDeal = (index + 1) % crowns.length;

  function play(action){
    const after = playCrown(current, action);
    if(after === current) return;
    setHint(null);
    setHistory([...history, after]);
    sound?.unlock();
    sound?.play(after.run.encounter.engineState.lastAction);
    if(after.result === 'win'){
      const best = crownBest(index, crownScore(after));
      setRecords(records.map((old,i) => i === index ? Math.max(old,best) : old));
      sound?.play({type:'clear'});
    }
  }
  function load(i){
    setHistory([startCrown(i)]);
    setHint(null);
  }
  function undo(){
    setHistory(history.slice(0,-1));
    setHint(null);
  }

  return <main className="forge machine crownBoard" data-result={result}>
    <div className="crownHeading">
      <button aria-label="Back to trials" onClick={onClose}>‹</button>
      <div><small>LEVEL {run.levelNumber} · GATE III</small>THREE CROWNS</div>
      {numerals.map((n,i) => <button key={n} aria-pressed={index === i} aria-label={'Deal ' + n}
        data-today={today === i} data-cleared={!!records[i]} onClick={() => i !== index && load(i)}>{n}</button>)}
    </div>
    <div className="crownLedger">
      <div><small>GOAL{reduction > 0 ? ' −' + reduction : ''}</small>{fmt(target)}</div>
      <div data-ready={won || ready} aria-live="polite">
        <small>{result ? 'SCORE' : rules.bankTax ? 'BANK · −' + rules.bankTax + '%' : 'BANK NOW'}</small>
        <span key={score}>{snap ? '—' : fmt(score)}</span>
      </div>
      <div><small>BEST</small>{records[index] ? fmt(records[index]) : '—'}</div>
    </div>
    <Furnace position={d.S} level={run.levelNumber} view={curseView(d,rules)}/>
    <Charge index={index} deal={d}/>
    <div className="crownFactors">
      <div>POT <b>{overswingPot(d)}</b></div>
      <div>MULT <b>×{overswingMultiplier(d)}</b></div>
      <div>CROWN <b>+{d.crownBonus}%</b></div>
    </div>
    <div className="crownMoves">
      3 MOVES
      {[0,1,2].map(i => <span key={i} data-filled={!!moves[i]}>
        {moves[i] ? moves[i].type === 'summon' ? '♛' : <CardLabel id={moves[i].card}/> : '·'}
      </span>)}
      1 BANK
    </div>
    {result ? <div className="crownResult" role="status">
      <small>{snap ? 'SNAP' : won ? perfect ? 'PERFECT' : 'GATE CLEARED' : 'SHORT BY ' + fmt(target-score)}</small>
      <strong>{snap ? 'POT LOST' : fmt(score)}</strong>
      <button onClick={() => load(index)}>REPLAY</button>
      <button onClick={won ? () => load(nextDeal) : undo}>{won ? 'DEAL ' + numerals[nextDeal] + ' ›' : 'UNDO'}</button>
    </div> : <>
      <div className="crownHand">
        {d.hand.map((id,i) => {
          const action = legal.find(a => a.type === 'steer' && a.index === i);
          return <button key={id} aria-label={label(id)} data-card={label(id)} data-royal={!!royalRank(id)}
            data-hint={hint?.type === 'steer' && hint.index === i}
            disabled={!action} onClick={() => play(action)}><CardFace id={id}/></button>;
        })}
      </div>
      <div className="crownButtons">
        <button className="crownSummon" disabled={!summon} onClick={() => play(summon)}
          data-hint={hint?.type === 'summon'}>
          <GameIcon kind="K"/><span><small>SUMMON</small>{summon ? <CardLabel id={next}/> : '—'}</span>
        </button>
        <button className="crownBank" disabled={!bank} data-ready={ready} onClick={() => play(bank)}
          data-hint={hint?.type === 'bank'}><small>BANK</small>{fmt(score)}</button>
      </div>
    </>}
    <div className="crownTools">
      <button disabled={history.length === 1} onClick={undo} data-hint={hint?.type === 'undo'}>UNDO</button>
      <button disabled={history.length === 1} onClick={() => load(index)}>RESET</button>
      <button disabled={!!result} onClick={() => setHint(bestCrownLine(current).actions[0] ?? {type:'undo'})}>HINT</button>
    </div>
  </main>;
}
