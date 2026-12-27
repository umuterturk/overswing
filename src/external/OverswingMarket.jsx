import Insignia from '../forge/Insignia.jsx';
import GameIcon from '../forge/GameIcon.jsx';
import React from 'react';
import GoldAmount from './GoldCoin.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import {ROYAL_NAMES,ROYAL_PRICES,ROYAL_RULES,ROYAL_MARKET_LEVEL} from './overswingRoyals.js';
import {campaignNextLevel} from './overswingCampaign.js';
import {WILD_RULES} from './overswingWilds.js';
import {summonCost} from './campaignBalance.js';
import {TACTIC_FEES,marketWildPrice,unlockedWilds} from './overswingJourney.js';
import './overswingMarket.css';

const ability={J:'Reveal the next FLIP',Q:'Move 12 left or right',K:'Up to double BANK',
  shield:'Save Pot & multipliers on SNAP',shuffle:'Replace ordinary hand cards',polarity:'Reverse a card and play it'};
export default function OverswingMarket({progress,onBack,onRoyal,onWild,onToggle,disabled=false,pendingPurchase=null}){
  const level=campaignNextLevel(progress.clearedChapterIds);
  const balance=progress.lifetimeGold,owned=progress.ownedRoyalIds,equipped=progress.equippedRoyalIds;
  const wilds=unlockedWilds(level);
  const item=(id,royal)=>{
    const has=royal&&owned.includes(id),active=has&&equipped.includes(id);
    const price=royal?ROYAL_PRICES[id]:marketWildPrice(progress,id);
    const title=royal?ROYAL_RULES[id].title:WILD_RULES[id].name;
    const buying=pendingPurchase===(royal?'royal:':'wild:')+id;
    const verb=has?(active?'UNEQUIP':'EQUIP'):price===0?'CLAIM':'BUY';
    return <div className={'stall'+(active?' equipped':'')} key={id}>
      {royal?<i className={'royalFace face'+id}><GameIcon kind={id}/><b>{id}</b></i>:<AbilityIcon kind={id}/>}
      <div className="itemCopy">
        <strong>{title}{!royal&&' ×'+progress.wildInventory[id]}</strong>
        <small>{ability[id]}{!royal&&' · '+TACTIC_FEES[id]+'g per use'}</small>
        {royal&&
          <small className="royalPerk">Summon · {summonCost[id]}g</small>}
        {royal&&!has&&level===ROYAL_MARKET_LEVEL[id]&&<small>Trial this level</small>}
      </div>
      <button type="button" disabled={disabled||!!pendingPurchase||(!has&&balance<price)}
        onClick={e=>has?onToggle(id):(royal?onRoyal:onWild)(id,e.currentTarget)}
        aria-label={verb+' '+title+(has||!price?'':' for '+price+' Gold')}>
        {buying?'BUYING…':has||!price?verb:<>{balance>=price?'BUY':'NEED'}<GoldAmount value={price}/></>}
      </button>
    </div>;
  };
  return <main className="forge marketHall" aria-label="Market">
    <div className="marketHead">
      <button type="button" onClick={onBack} disabled={!!pendingPurchase} aria-label="Back to map">‹</button>
      <h1><Insignia kind="market"/>MARKET</h1>
      <strong data-oj-treasury><GoldAmount value={balance}/></strong>
    </div>
    <div className="wares">
      <div className="merchantArt" aria-hidden="true"/>
      <h2>ROYALS <small>PERMANENT · {equipped.length} EQUIPPED</small></h2>
      <p className="summonTerms">Summoning costs gold each time you play a Royal.</p>
      {ROYAL_NAMES.filter(id=>owned.includes(id)||level>=ROYAL_MARKET_LEVEL[id]).map(id=>item(id,true))}
      <h2>TACTICS <small>{wilds.length?'ONE CHARGE':'UNLOCK AT LEVEL 8'}</small></h2>
      {wilds.map(id=>item(id,false))}
    </div>
  </main>;
}
