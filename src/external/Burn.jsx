import React, {useLayoutEffect, useRef, useState} from 'react';
import {CardFace} from '../forge/CardFace.jsx';
import {playCardBurn} from '../forge/CardBurn.jsx';
import {reduced} from '../forge/Effects.jsx';
import {sayDirection} from '../forge/direction.js';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import GoldAmount from './GoldCoin.jsx';
import {AbilityDialog} from './AbilityDialog.jsx';
import {burnRefillCount, journeyGoldBalance} from './overswingJourney.js';
import {label, signed} from './engines.js';
import './burn.css';

// Commit on confirmation. Keep only the old board visible until the paper is
// gone, so a background/reload never gives back a card or charges twice.
export function useBurnPresentation(run, hand, onBurn, sound, setOpen) {
  const [burnFrame, hold] = useState(null);
  const stop = useRef(null);
  const last = run?.encounter.engineState.lastAction;
  const presented = useRef(last);
  useLayoutEffect(() => () => stop.current?.(), []);
  function confirmBurn(index) {
    if (stop.current) return;
    const card = run.encounter.engineState.deal.hand[index];
    const element = hand.current?.querySelector('[data-hand-card="' + card + '"]');
    if (!onBurn(index, card)) return;
    setOpen(false);
    hold(run);
    sound?.unlock();
    sound?.play({type:'burn'});
    stop.current = playCardBurn(element, () => {
      stop.current = null;
      hold(null);
    });
  }
  // Deal only the actual fresh cards. Never animate a carried Royal or replay
  // the effect when the user resumes a previously saved board.
  useLayoutEffect(() => {
    if (burnFrame || last === presented.current) return;
    presented.current = last;
    if (last?.type !== 'burn' || !hand.current || document.hidden || reduced()) return;
    const tray = hand.current;
    const cards = [...tray.querySelectorAll('[data-hand-card]')];
    const motions = cards.map((el,slot) => {
      const i = last.refilled.indexOf(Number(el.dataset.handCard));
      if (i < 0) {
        if (!last.refilled.length && slot >= last.index)
          return el.animate([{translate:'105% 0'},{translate:'none'}],{duration:205,easing:'ease-out'});
        return;
      }
      return el.animate([
        {opacity:0,transform:'translate(60%, -27%) rotate(9deg) scale(.86)'},
        {opacity:1,offset:.38},
        {transform:'translateY(3%) rotate(-1deg)',offset:.78},
        {transform:'none',opacity:1},
      ], {duration:260,delay:i*32,fill:'backwards',easing:'cubic-bezier(.2,.7,.3,1)'});
    });
    if (last.refilled.length) sound?.play({type:'dealCard',index:0});
    return () => motions.forEach(m => m?.cancel());
  }, [last, burnFrame, hand]);
  return {burnFrame, confirmBurn};
}

export function BurnApproval({run, offer, payout, multiplier, onConfirm, onClose}) {
  const {hand} = run.encounter.engineState.deal;
  const choices = hand.flatMap((id, i) => id < 40 ? [i] : []);
  const [index, select] = useState(choices.length === 1 ? choices[0] : null);
  const refill = burnRefillCount(run,index);
  const selected = index !== null;
  const balance = journeyGoldBalance(run);
  return <AbilityDialog title="BURN A CARD" onClose={onClose}
    crest={<div className="tactic-crest" data-kind="burn"><AbilityIcon kind="burn"/></div>}>
    <div className="tactic-copy">{multiplier>1?'Keep your pot and ×'+multiplier+' multiplier.':'Remove a card without playing it.'} The pendulum stays put.</div>
    <div className="burnCards" role="group" aria-label="Choose one card to burn">
      {choices.map(i => <button key={hand[i]} type="button" aria-pressed={index===i}
        aria-label={label(hand[i])+', '+sayDirection(signed(hand[i]))} data-burn-card={hand[i]}
        onClick={()=>select(i)}><CardFace id={hand[i]}/></button>)}
    </div>
    <div className="burnPreview" aria-live="polite">
      {!selected?'Choose a card to remove':refill?'Refill with '+refill+(refill===1?' card':' cards'):
        choices.length===1&&hand.length>2?'Choose a Royal to carry next':'No replacement card'}
    </div>
    <div className="tactic-note">One Burn per gate{payout!==null?' · Bank value '+payout.toLocaleString('en-US'):''}</div>
    <button className="abilityConfirm burnConfirm" type="button"
      disabled={!selected||!offer.affordable} onClick={()=>onConfirm(index)}>
      BURN{selected?' '+label(hand[index]):''} <GoldAmount value={offer.price}/>
    </button>
    <div className="deck-wallet">
      {offer.affordable?'Balance ':'Not enough gold · '}<span data-oj-treasury><GoldAmount value={balance}/></span>
    </div>
  </AbilityDialog>;
}
