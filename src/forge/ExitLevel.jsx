import Insignia from '../forge/Insignia.jsx';
import React,{useLayoutEffect,useRef} from 'react';

export default function ExitLevel({run,onStay,onPause,onExit,market,secured}){
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="exitLevel" aria-labelledby="leave-title"
    onCancel={event=>{event.preventDefault();onStay();}}>
    <Insignia kind={onPause?"pause":"exit"}/>
    <small>{run.mode==='daily'?'DAILY TRIAL':run.mode==='endless'?'WAVE '+run.wave:'LEVEL '+run.levelNumber} · GATE {(run.shopForGate??run.encounterIndex)+1}</small>
    <h2 id="leave-title">{market?'END RUN TO SHOP?':'LEAVE LEVEL?'}</h2>
    <p>{run.mode==='daily'||run.mode==='endless'?'Leaving ends this trial. Your campaign is unaffected.':secured?'Your banked gold is safe.':run.phase==='playing'?
      'Ending the run loses this gate’s progress. You keep gold from cleared gates.':
      'Ending the run keeps gold from cleared gates.'}</p>
    <button type="button" className="trailPlay" onClick={onStay}>{onPause?'KEEP PLAYING':'CANCEL'}</button>
    {onPause&&<button type="button" onClick={onPause}>PAUSE &amp; RETURN TO MAP</button>}
    <button type="button" className="endRun" onClick={onExit}>{market?'END RUN & SHOP':'END RUN & EXIT'}</button>
  </dialog>;
}
