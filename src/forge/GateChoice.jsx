import GameIcon from './GameIcon.jsx';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {reduced} from './Effects.jsx';
import './gate-choice.css';

export function GateChoice({run,finish}){
  const fee=run.encounter.summonFee||0;
  const {deal:d}=run.encounter.engineState;
  const dialog=useRef(null);
  const [open,setOpen]=useState(true);
  const [first,setFirst]=useState(true);
  useLayoutEffect(()=>{
    const el=dialog.current;
    if(!open)return;
    el.showModal();
    return ()=>el.close();
  },[open]);
  const more=()=>{setFirst(false);setOpen(false);};
  return <>
    <button type="button" className="cashGate" onClick={()=>setOpen(true)}>FINISH GATE ›</button>
    <dialog ref={dialog} className={'gateChoice'+(first&&!reduced()?' arriving':'')}
      aria-labelledby="gate-earned" onCancel={e=>{e.preventDefault();more();}}>
      <div className="gatePlaque">
        <small>GATE {run.encounterIndex+1} / 3</small>
        <h2 id="gate-earned">GOAL REACHED</h2>
        <strong><GameIcon kind="gold" className="mint"/> {(d.T-fee).toLocaleString('en-US')}</strong>
        {fee>0&&<small>{d.T.toLocaleString('en-US')} BANKED − {fee} SUMMON FEES</small>}
        <p>{d.pot.length?'Unbanked Pot will be lost.':'Your gold is safe.'}</p>
        <button type="button" className="claimGate" onClick={finish}>FINISH GATE ›</button>
        <button type="button" className="moreGold" onClick={more}>PLAY FOR MORE GOLD</button>
      </div>
    </dialog>
  </>;
}
