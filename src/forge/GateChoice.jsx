import {gatePayout} from '../external/overswingJourney.js';
import {LAST_FLAME_RELICS} from '../external/overswingJourneyContent.js';
import GameIcon from './GameIcon.jsx';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {reduced} from './Effects.jsx';
import './gate-choice.css';

export function GateChoice({run,finish}){
  const fee=run.encounter.summonFee||0;
  const {deal:d,lastAction:bank}=run.encounter.engineState;
  const hits=bank?.type==='bank'?bank.hits||[]:[];
  const relic=run.relicIds.find(id=>hits.includes(LAST_FLAME_RELICS[id].archetype));
  const royal=hits.find(id=>['Jack','Queen','King'].includes(id));
  const gold=run.balance71||run.opening?gatePayout(run):d.coin??d.T;
  const dialog=useRef(null);
  const [open,setOpen]=useState(true);
  const [first,setFirst]=useState(true);
  useLayoutEffect(()=>{
    const el=dialog.current;
    if(!open)return;
    el.showModal();
    return ()=>el.close();
  },[open]);
  const canContinue = !run.opening || run.encounterIndex !== 0;
  const more=()=>{setFirst(false);setOpen(false);};
  return <>
    <button type="button" className="cashGate" onClick={()=>setOpen(true)}>FINISH GATE ›</button>
    <dialog ref={dialog} className={'gateChoice'+(first&&!reduced()?' arriving':'')}
      aria-labelledby="gate-earned" onCancel={e=>{e.preventDefault();if(canContinue)more();}}>
      <div className="gatePlaque">
        <small>GATE {run.encounterIndex+1} / 3</small>
        <h2 id="gate-earned">GOAL REACHED</h2>
        {first&&hits.length>0&&<div className="victoryLink">
          {relic&&<GameIcon kind={relic}/>}
          {royal&&<i>{royal[0]}</i>}
          <span>✦ +{bank.points.toLocaleString('en-US')}</span>
        </div>}
        {d.coin!=null&&<small>✦ {d.T.toLocaleString('en-US')} / {run.encounter.effectiveTarget.toLocaleString('en-US')}</small>}
        <strong><GameIcon kind="gold" className="mint"/> {Math.max(0,gold-fee).toLocaleString('en-US')}</strong>
        {fee>0&&<small>{gold.toLocaleString('en-US')} BANKED − {Math.min(fee,gold)} SUMMON FEES</small>}
        <p>{run.balance71?'Extra points do not increase gold.':d.pot.length?'Unbanked Pot will be lost.':'Your gold is safe.'}</p>
        <button type="button" className="claimGate" onClick={finish}>FINISH GATE ›</button>
        {canContinue && <button type="button" className="moreGold" onClick={more}>{run.balance71||run.opening?'KEEP PLAYING':'PLAY FOR MORE GOLD'}</button>}
      </div>
    </dialog>
  </>;
}
