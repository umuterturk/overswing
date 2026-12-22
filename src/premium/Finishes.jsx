import {CardFace} from '../forge/CardFace.jsx';
import Insignia from '../forge/Insignia.jsx';
import React,{useState,useEffect,useRef} from 'react';
import GoldAmount from '../external/GoldCoin.jsx';
import {FINISHES,ownsFinish,equipFinish} from './finishes.js';
import './finishes.css';

export function FinishSample({id}){
  return <span className="finishSample" data-swatch={id} aria-hidden="true">
    <span className="finishBack"/>
    <span className="finishFace"><CardFace id={0}/></span>
  </span>;
}

function Approval({finish,gold,onBuy,onCancel}){
  const ref=useRef(null);
  useEffect(()=>{
    const node=ref.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className="finishAsk" aria-labelledby="finishTitle" onCancel={onCancel}>
    <FinishSample id={finish.id}/>
    <h2 id="finishTitle">{finish.name}</h2>
    <p>Spend <GoldAmount value={finish.price}/> from your campaign to unlock this finish permanently?</p>
    <p>You’ll have <GoldAmount value={gold-finish.price}/> left. This purchase can’t be undone.</p>
    <button type="button" onClick={onCancel} className="hallBack">CANCEL</button>
    <button type="button" onClick={onBuy} className="hallAction">SPEND <GoldAmount value={finish.price}/></button>
  </dialog>;
}

export function Finishes({frontier,profile,onChange,locked=false}){
  const [pending,ask]=useState(null);
  const gold=profile.lifetimeGold || 0;
  const apply=(id,confirmed=false)=>{
    onChange(current=>equipFinish(current,id,{locked,confirmed}));
    ask(null);
  };
  return <section className="finishes">
    <div className="finishBalance"><small>CAMPAIGN GOLD</small><GoldAmount value={gold}/></div>
    <p>{locked?'Finish your run to buy a new style.':'Card styles are permanent. They never change your score.'}</p>
    <div className="finishGrid">
      {FINISHES.map(f=>{
        const owned=ownsFinish(profile,f), active=(profile.finishId||'original')===f.id;
        if(f.reward&&!owned)return frontier>=25?<button key={f.id} disabled><Insignia kind="lock"/>One flame remains</button>:null;
        const canBuy=!locked&&!f.reward&&gold>=f.price;
        return <button type="button" key={f.id} data-swatch={f.id} aria-pressed={active}
          disabled={active||(!owned&&!canBuy)}
          onClick={()=>owned?apply(f.id):ask(f)}>
          <FinishSample id={f.id}/>
          <b>{f.name}</b>
          <span className="finishPrice">{active?'EQUIPPED':owned?'EQUIP':f.reward?'CLEAR LEVEL 30':
            <>{canBuy?'UNLOCK ':''}<GoldAmount value={f.price}/></>}</span>
        </button>;
      })}
    </div>
    {pending && !locked && gold>=pending.price && <Approval finish={pending} gold={gold}
      onCancel={()=>ask(null)} onBuy={()=>apply(pending.id,true)}/>}
  </section>;
}
export default Finishes;
