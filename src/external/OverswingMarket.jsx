import React from 'react';
import GoldAmount from './GoldCoin.jsx';
import {ROYAL_NAMES,ROYAL_PRICES,ROYAL_RULES} from './overswingRoyals.js';
import {campaignNextLevel} from './overswingCampaign.js';
import {WILD_RULES} from './overswingWilds.js';
import {MARKET_WILD_PRICES,unlockedWilds} from './overswingJourney.js';
import './overswingMarket.css';

const fmt=n=>Number(n).toLocaleString('en-US');
export default function OverswingMarket({progress,onBack,onRoyal,onWild,onToggle,disabled=false,pendingPurchase=null}){
  const level=campaignNextLevel(progress.clearedChapterIds);
  const balance=progress.lifetimeGold||0,owned=progress.ownedRoyalIds||[],equipped=progress.equippedRoyalIds||[];
  return <main className="oj-shell om-market" aria-label="Market">
    <header className="om-head">
      <button className="oj-back" type="button" onClick={onBack} disabled={!!pendingPurchase}>‹ MAP</button>
      <h1>MARKET</h1>
      <strong data-oj-treasury><GoldAmount value={balance}/></strong>
    </header>
    {disabled&&<p className="om-lock">PURCHASES LOCKED DURING A FIGHT</p>}
    {level>=6&&<section className="om-section" aria-label="Permanent Royal cards">
      <div className="om-section-heading"><strong>ROYALS</strong><small>PERMANENT · TAP OWNED TO EQUIP</small></div>
      <div className="om-items">{ROYAL_NAMES.filter(id=>owned.includes(id)||level>=({J:6,Q:9,K:12})[id]).map(id=>{
        const has=owned.includes(id),isEquipped=equipped.includes(id),price=ROYAL_PRICES[id],info=ROYAL_RULES[id];
        return <button key={id} type="button" className={'om-item'+(has?' om-owned':'')+(pendingPurchase==='royal:'+id?' om-buying':'')}
          disabled={disabled||!!pendingPurchase||(!has&&balance<price)} onClick={e=>has?onToggle?.(id):onRoyal(id,e.currentTarget)}
          title={info.description} aria-label={has?info.title+(isEquipped?' equipped':' unequipped'):'Buy '+info.title+' for '+fmt(price)+' Gold'}>
          <span className="om-item-symbol om-royal-symbol">{id}</span>
          <span className="om-item-name">{info.title}</span>
          <span className="om-item-price">{has?(isEquipped?'EQUIPPED':'EQUIP'):<GoldAmount value={price}/>}</span>
        </button>;
      })}</div>
    </section>}
    <section className="om-section" aria-label="Consumable Wild cards">
      <div className="om-section-heading"><strong>TACTICS</strong><small>{level<10?'ONCE PER GATE':'TWO DIFFERENT PER GATE'}</small></div>
      <div className="om-items">{unlockedWilds(level).map(id=>{
        const info=WILD_RULES[id],price=MARKET_WILD_PRICES[id];
        return <button key={id} type="button" className={'om-item'+(pendingPurchase==='wild:'+id?' om-buying':'')}
          disabled={disabled||!!pendingPurchase||balance<price} onClick={e=>onWild(id,e.currentTarget)}
          title={info.description}
          aria-label={'Buy '+info.name+' for '+fmt(price)+' Gold'}>
          <span className="om-item-symbol">{info.symbol}</span>
          <span className="om-item-name">{info.name.replace('WILD ','')}
            <small>×{progress.wildInventory?.[id]||0}</small></span>
          <span className="om-item-price"><GoldAmount value={price}/></span>
        </button>;
      })}</div>
    </section>
  </main>;
}
