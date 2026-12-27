import {bosses} from '../external/campaignBalance.js';
import {bossCue,curseView,rangeLabel} from '../external/overswingCurses.js';
import React, {useEffect, useRef, useState} from 'react';
import {familyFactor} from '../external/overswingCombos.js';
import {bossPenalty} from '../external/overswingCampaign.js';
import {bossFor,heroFor,encounterDescription} from '../external/overswingEncounters.js';
import {LAST_FLAME_RELICS} from '../external/overswingJourneyContent.js';
import {journeyCanMirror,canFinishGate} from '../external/overswingJourney.js';
import {relicStatus} from '../external/overswingRelics.js';
import {label} from "../external/engines.js";
import RelicArt from './RelicArt.jsx';
import './loadout.css';

const triggers={
  berserker:'Two safe FLIPs',duelist:'Two crossings',treasurer:'Second or later 60+ Gold BANK',
  royalist:'Safe Jack reveal, Queen crossing or held Crown',alchemist:'Zero Break or Resonance',
  necromancer:'After a SNAP, cross or land two safe FLIPs',
};
function LoadoutSheet({run,rules,selected,hero,boss,close,mirror,help}){
  const sheet=useRef(null);
  const deal=run.encounter.engineState.deal;
  const tracker=run.encounter.challenge;
  const phoenix=run.relicIds.includes('phoenix_heart')&&run.relicIds.includes('ashen_remains');
  const relics=[...run.relicIds].sort((a,b)=>Number(b===selected)-Number(a===selected));
  useEffect(()=>{
    const node=sheet.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog className="loadout-sheet" ref={sheet} aria-label="Gate and relic details" onCancel={close}
    onClick={e=>{if(e.target===sheet.current)close();}}>
    <section>
      <div className="loadout-head">
        <h2>GATE {run.encounterIndex+1} · YOUR BUILD</h2>
        <button type="button" onClick={close} aria-label="Close build">×</button>
      </div>
      <div className="loadout-body">
        {canFinishGate(run)&&<p><b>SECURED</b>Your goal is locked. Extra swings can only add to your winnings.</p>}
        {hero&&<p><b>{hero.name} <em>{tracker?.heroCount||0}/{hero.limit}</em></b>{encounterDescription(hero,rules.factor)}</p>}
        {boss&&run.balance71&&<p className="loadout-curse">{boss[1]}</p>}
        {boss&&!run.balance71&&<p className="loadout-curse"><b>{boss.name} <em>{tracker?.bossCount||0}/{boss.limit}</em></b>
          {encounterDescription(boss,rules.factor)} {!canFinishGate(run)&&<>A SNAP also raises the target by {Math.round(bossPenalty(run.levelNumber)*(rules.factor||1))}.</>}
        </p>}
        <small className="loadout-rules">LIMIT {rangeLabel(curseView(deal,rules))}
          {rules.bankTax>0&&' · BANK TAX '+rules.bankTax+'%'}
          {rules.maxFlips&&' · FLIPS '+deal.flips+'/'+rules.maxFlips}
        </small>
        {!run.balance71&&rules.comboLevel>=12&&<p><b>◆ ◆ ◆</b>Every third BANK of 60 Gold or more adds points. The seals last one gate.</p>}
        {deal.pot.length>0&&<p><b>CARDS IN POT</b>{deal.pot.map(id=>label(id)).join(" · ")}</p>}
        {phoenix&&<p>Recovery is capped at 60% of the lost Pot or 24 points, whichever is smaller.</p>}
        {relics.map(id=>{
          const r=LAST_FLAME_RELICS[id],state=relicStatus(id,deal,run.encounter.relicUses);
          return <div key={id} className="loadout-line" data-rarity={r.rarity} data-focus={id===selected||undefined}>
            <div><RelicArt id={id}/></div>
            <div>
              <b>{r.title}{state&&<em>{state}</em>}</b>
              {r.description}
              {!run.balance71&&!!rules.comboLevel&&<small className="familyDetail">✦ ×{Number(familyFactor(rules.comboLevel,r.archetype).toFixed(3))} · {triggers[r.archetype]}</small>}
              {id==='mirror_shard'&&journeyCanMirror(run)&&
                <button className="loadout-mirror" type="button" onClick={()=>{close();mirror();}}>REVERSE A CARD ›</button>}
            </div>
          </div>;
        })}
      </div>
      <button type="button" className="loadout-help" onClick={()=>{close();help();}}>HOW TO PLAY</button>
    </section>
  </dialog>;
}

export default function Loadout({run,rules,quote,mirror,help}){
  const [selected,setSelected]=useState(null);
  const {engineState,challenge,relicUses}=run.encounter;
  const {lastAction:last,deal}=engineState;
  const {relicIds:ids}=run;
  const hero=heroFor(run.heroId);
  const boss=run.encounterIndex===2?(run.balance71?bosses[run.levelNumber]:bossFor(run.levelNumber)):null;
  const view=curseView(deal,rules);
  const cue=run.balance71 && bossCue(view);
  const triggered=last?.modifiersApplied||[];
  const canMirror=journeyCanMirror(run);
  const notices=triggered.filter(id=>ids.includes(id));
  const notice=(last?.type!=='wild'&&challenge?.feedback)||(notices.length===1?LAST_FLAME_RELICS[notices[0]].title:
    notices.length>1?notices.length+' RELICS ACTIVATED':'');
  // Count game actions rather than renders, so an unrelated animation or
  // sound-setting change cannot restart the arrival flash.
  const step=[deal.pos,deal.hand.join('.'),deal.bankCount,deal.swingNo].join('/');
  return <div className="loadout-bar" data-slots={ids.length}>
    <button type="button" className="loadout-limit" onClick={()=>setSelected('rules')} aria-label="Gate rules and build">
      <span>LIMIT {rangeLabel(view)}</span>
      {rules.bankTax>0&&<small>TAX {rules.bankTax}%</small>}
    </button>
    <div className="loadout-slots" role="group" aria-label="Equipped relics">
      {ids.map(id=>{
        const meta=LAST_FLAME_RELICS[id];
        const state=id==='mirror_shard'&&canMirror?'USE':relicStatus(id,deal,relicUses);
        const active=triggered.includes(id);
        const primed=quote?.hits?.includes(meta.archetype);
        const partial=!run.balance71&&rules.comboLevel&&!primed&&(
          (meta.archetype==='berserker'&&deal.chain?.flips===1)||
          (meta.archetype==='duelist'&&deal.chain?.swings===1)||
          (meta.archetype==='treasurer'&&deal.solids>0)||
          (meta.archetype==='necromancer'&&deal.chain?.recovery)||
          (meta.archetype==='royalist'&&deal.chain?.scouting));
        return <button type="button" key={id} className="loadout-slot" data-relic={id}
          data-family={meta.archetype} data-charge={primed?'full':partial?'half':undefined}
          data-rarity={meta.rarity} data-state={state||undefined}
          onClick={()=>setSelected(id)} aria-label={meta.title+(primed?', bonus ready':'')+(state?', '+state:'')+'. Show details'}>
          <RelicArt id={id}/>
          {state&&<span className="loadout-charge">{state}</span>}
          {active&&<i key={step} className="loadout-flash" aria-hidden="true"/>}
        </button>;
      })}
    </div>
    <button className="loadout-details" type="button" onClick={()=>setSelected('hero')}
      aria-label="Hero and build" data-spent={challenge?.heroCount>=hero.limit||undefined}>
      <i className={'hallPortrait '+hero.id}/><span>{hero.name}</span><small>{challenge?.heroCount||0} / {hero.limit}</small>
    </button>
    {boss&&<button className="loadout-details" type="button" onClick={()=>setSelected('boss')}
      data-boss data-warning={cue && (view.flipsUntilBell===1 || (view.remaining!=null && view.remaining<=3) ||
        (view.id==='press' && view.right>6 && view.moves%3===2)) || undefined}
      aria-label={cue ? boss[1]+' '+cue+'. Boss ability and build' : 'Boss ability and build'}>
      <span>BOSS ›</span><small>{cue || (canFinishGate(run)?'CLEAR':'SNAP +'+Math.round(bossPenalty(run.levelNumber)*(rules.factor||1)))}</small>
    </button>}
    <button type="button" className="loadout-guide" onClick={help} aria-label="How to play">?</button>
    {notice&&<output key={step} className="loadout-change">{notice}</output>}
    {selected!==null&&<LoadoutSheet run={run} rules={rules} hero={hero} boss={boss} selected={selected}
      close={()=>setSelected(null)} mirror={mirror} help={help}/>}
  </div>;
}
