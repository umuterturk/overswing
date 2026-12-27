import React from 'react';
import {createPortal} from 'react-dom';
import {suit,label,signed,SUITS} from './engines.js';
import {sayDirection} from '../forge/direction.js';
import GoldAmount from './GoldCoin.jsx';
import {journeyGoldBalance} from './overswingJourney.js';
import {revealOffer,sortDeckCards} from './overswingReveal.js';
import './revealedCards.css';

function RevealedMiniCard({id}){
  const symbol=SUITS[suit(id)],red=suit(id)<2,value=label(id).slice(0,-1);
  return <span className={'os8-revealed-card os8-revealed-deck'+
    (red?' os8-revealed-red':' os8-revealed-black')}
    role="img" aria-label={label(id)+' still in the deck, '+sayDirection(signed(id))}>
    <span className="os8-revealed-corner"><b>{value}</b></span>
    <span className="os8-revealed-pip" aria-hidden="true">{symbol}</span>
  </span>;
}
export default function RevealedCards({deal,run,onPurchase,onClose,pending=false}){
  const remaining=deal.deck.slice(deal.pos);
  const paid=new Set(run?.revealedCardIds||[]);
  // Cards that have already been drawn are no longer future deck cards.
  const cards=remaining.filter(id=>paid.has(id)).sort(sortDeckCards);
  const offer=revealOffer(run),gold=journeyGoldBalance(run);
  const insufficient=offer && gold<offer.price;
  return <AbilityDialog title="REMAINING DECK" pending={pending} onClose={onClose}>
        <div className="deck-count" aria-live="polite">
          <b>{remaining.length}</b> {remaining.length===1?'card':'cards'} left
        </div>
        {offer?<div className="deck-offer">
          <div>Draw order stays hidden.</div>
          <button className="os8-reveal-all" type="button"
            disabled={pending||insufficient} onClick={e=>onPurchase?.(e.currentTarget)}
            aria-label={'Reveal all '+offer.count+' deck cards for '+offer.price+' Gold'}>
            <strong>REVEAL</strong>
            <GoldAmount value={offer.price}/>
          </button>
          <div className="deck-wallet">
            {insufficient?'Not enough gold · ':''}Balance <span data-oj-treasury><GoldAmount value={gold}/></span>
          </div>
        </div>:cards.length?<div className="deck-contents">
          <div>Sorted by rank and suit</div>
          <div className="os8-revealed-gallery" tabIndex={0} role="group" aria-label="Revealed cards">
            {cards.map(id=><RevealedMiniCard key={id} id={id}/>)}
          </div>
        </div>:remaining.length>0 && <div>Reveal unavailable</div>}
  </AbilityDialog>;
}

export function AbilityDialog({title,crest,pending,onClose,children}){
  const close=React.useRef(null);
  React.useEffect(()=>{
    const previous=document.activeElement;
    close.current.focus({preventScroll:true});
    return ()=>previous?.focus({preventScroll:true});
  },[]);
  function handleKey(e){
    if(e.key==='Escape'&&!pending)onClose();
    if(e.key!=='Tab')return;
    const controls=[...e.currentTarget.querySelectorAll('button:enabled,[tabindex="0"]')];
    e.preventDefault();
    const i=controls.indexOf(document.activeElement);
    controls[(i+controls.length+(e.shiftKey?-1:1))%controls.length]?.focus();
  }
  return createPortal(<div className="os8-history-overlay deck-shade" role="presentation">
    <div className="deck-shell">
      <section className="os8-revealed-dialog" role="dialog" aria-modal="true"
        aria-labelledby="os8-history-title" onKeyDown={handleKey}>
        {crest||<div className="deck-crest" aria-hidden="true"/>}
        <button type="button" ref={close} className="os8-history-close"
          onClick={onClose} disabled={pending} aria-label={'Close '+title.toLowerCase()}>×</button>
        <h3 id="os8-history-title">{title}</h3>
        <div className="deck-divider" aria-hidden="true">◆</div>
        {children}
      </section>
    </div>
  </div>,document.body);
}
