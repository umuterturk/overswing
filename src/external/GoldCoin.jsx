import GameIcon from '../forge/GameIcon.jsx';
import React from 'react';
import './goldCoin.css';

// One pixel-art coin for every Gold amount in Overswing.
// Cosmetic only: Gold remains the same single spendable currency.
export function GoldCoin({size='sm',shine=true}){
  return <span className={'os-gold-coin os-gold-coin-'+size+
    (shine?' os-gold-coin-shine':'')} aria-hidden="true">
    <GameIcon kind="gold"/>
  </span>;
}

// Use this for *all* Gold values so amounts, costs and payouts share one icon.
// Numbers retain the caller's type styling; aria-label includes the unit once.
export default function GoldAmount({value,prefix='',showLabel=false,size='sm'}){
  const formatted=Number(value).toLocaleString('en-US');
  const spokenPrefix=prefix==='+'?'plus ':prefix==='−'||prefix==='-'?'minus ':prefix;
  return <span className={'os-gold-amount os-gold-amount-'+size}
    role="img" aria-label={spokenPrefix+formatted+' Gold'}>
    <GoldCoin size={size}/>
    <span className="os-gold-amount-value" aria-hidden="true">{prefix}{formatted}</span>
    {showLabel&&<span className="os-gold-amount-label" aria-hidden="true">GOLD</span>}
  </span>;
}
