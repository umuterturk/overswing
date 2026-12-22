import RelicArt from "../premium/RelicArt.jsx";
import React,{useEffect} from 'react';
import {LAST_FLAME_RELICS} from '../external/overswingJourneyContent.js';
import {ROYAL_RULES} from '../external/overswingRoyals.js';
import GameIcon from './GameIcon.jsx';
import DoomFire from '../external/DoomFire.jsx';
import scoutArt from './scout.webp';
import './discovery.css';

const lessons={
  vault_seal:'Your first BANK keeps every hand slot.',
  swing_coil:'Your first hand card to cross zero adds +1 extra SWING.',
  steady_hand:'Keep your SWING the first time a hand card misses the crossing.'
};

export default function Discovery({id,royal=false,onTake,sound}){
  const card=royal?ROYAL_RULES[id]:LAST_FLAME_RELICS[id];
  useEffect(()=>{
    const timer=setTimeout(()=>sound.play({type:royal?'summon':'forgeHit'}),440);
    return ()=>clearTimeout(timer);
  },[id,royal]);
  return <main className="forge discovery">
    <DoomFire className="discoveryFire" width={120} height={48}/>
    <section aria-labelledby="reward-name">
      <p>{royal?'ROYAL UNLOCKED':'NEW RELIC'}</p>
      <div className={'artifact '+(royal?'royalArt':'seal')}>
        {royal?(id==='J'?<img src={scoutArt} alt="Jack"/>:<><GameIcon kind={id}/><strong>{id}</strong></>):<span className="reward-art"><RelicArt id={id}/></span>}
      </div>
      <h2 id="reward-name">{card.title}</h2>
      <div className="lessonText">{id==='J'?'Play the Jack safely to see the next FLIP.':royal?card.description:lessons[id]||card.description}</div>
      <small>{royal?'YOURS FOREVER':'LASTS THIS RUN'}</small>
      <button type="button" onClick={onTake}>{royal?'CONTINUE':'EQUIP RELIC'}</button>
    </section>
  </main>;
}
