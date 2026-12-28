import React,{useState} from 'react';
import {AbilityDialog} from './AbilityDialog.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import GoldAmount from './GoldCoin.jsx';
import {journeyGoldBalance,tacticOffer,journeyCanUseWild} from './overswingJourney.js';
import {label,signed,suit} from './engines.js';
import {royalRank} from './overswingRoyals.js';
import {forecast} from './overswingCurses.js';
import {moveLabel, sayDirection} from '../forge/direction.js';

const copy={
  shield:['EMBER SHIELD','Keep your pot and multipliers on the next SNAP this gate.','ARM'],
  shuffle:['WILD SHUFFLE','Shuffle ordinary hand cards back into the deck and redraw.','SHUFFLE'],
  polarity:['POLARITY','Pick a card to play in the direction shown. Arrows are reversed.','PLAY'],
  mirror_shard:['MIRROR SHARD','Pick an ordinary card to play in the direction shown. Arrows are reversed.','PLAY']
};

export default function TacticApproval({id,run,bounds,pending,onClose,onConfirm}){
  const [index,select]=useState(null);
  const [title,description,verb]=copy[id];
  const mirror=id==='mirror_shard';
  const picking=mirror||id==='polarity';
  const {deal}=run.encounter.engineState;
  const offer=tacticOffer(run,id);
  const balance=journeyGoldBalance(run);
  const short=offer&&balance<offer.price;
  const disabled=pending||(picking&&index===null)||(!mirror&&!journeyCanUseWild(run,id));
  return <AbilityDialog title={title} onClose={onClose} pending={pending}
    crest={<div className="tactic-crest" data-kind={id}><AbilityIcon kind={id}/></div>}>
    <div className="tactic-copy">{description}</div>
    {id==='shield'&&!run.balance71&&run.encounterIndex===2&&<div className="tactic-note">Boss penalties still apply.</div>}
    {picking&&<div className="os8-wild-polarity-cards tactic-cards">
      {deal.hand.map((card,i)=>{
        if(card>=40&&(mirror||!['J','K'].includes(royalRank(card))))return null;
        const value=-signed(card);
        const result=forecast(bounds,deal.S,value);
        const warning=result.snap?'SNAP':result.resetsFour?'RESET ×1':result.S===0&&deal.S!==0?'ZERO BREAK':'';
        return <button key={i} type="button" aria-pressed={i===index} disabled={pending}
          aria-label={label(card) + ', reversed to ' + sayDirection(value) + ' ' + warning}
          data-red={suit(card)<2||undefined} onClick={()=>select(i)}>
          <strong>{label(card)}</strong><span>{moveLabel(value)}</span>
          <small>{warning||'STEER'}</small>
        </button>;
      })}
    </div>}
    {offer&&<div className="tactic-note">{offer.item?
      <>Buy {offer.item.toLocaleString('en-US')} + use {offer.fee}</>:
      offer.price===0?'Challenge reward':offer.stock===1?'Uses your last charge':<>Uses 1 of {offer.stock} charges</>}</div>}
    <button className="abilityConfirm tactic-confirm" type="button"
      disabled={disabled} onClick={e=>onConfirm(id,index,e.currentTarget)}>
      {verb}{offer&&<GoldAmount value={offer.price}/>}
    </button>
    {offer&&<div className="deck-wallet">
      {short?'Not enough gold · ':''}Balance <span data-oj-treasury><GoldAmount value={balance}/></span>
    </div>}
  </AbilityDialog>;
}
