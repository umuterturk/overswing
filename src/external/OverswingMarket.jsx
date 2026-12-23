import Insignia from '../forge/Insignia.jsx';
import GameIcon from '../forge/GameIcon.jsx';
import React from 'react';
import GoldAmount from './GoldCoin.jsx';
import AbilityIcon from './OverswingAbilityIcon.jsx';
import {ROYAL_NAMES,ROYAL_PRICES,ROYAL_RULES,ROYAL_MARKET_LEVEL,ROYAL_REWARD_LEVEL} from './overswingRoyals.js';
import {campaignNextLevel} from './overswingCampaign.js';
import {WILD_RULES} from './overswingWilds.js';
import {TACTIC_FEES,marketWildPrice,unlockedWilds,MARKET_FEES,summonFees,SUMMON_PROTECTION} from './overswingJourney.js';
import './overswingMarket.css';

const ability={J:'Reveal the next FLIP',Q:'Choose +12 or −12',K:'Up to double BANK',
  shield:'Save Pot & multipliers on SNAP',shuffle:'Replace ordinary hand cards',polarity:'Reverse a card and play it'};
export default function OverswingMarket({progress,onBack,onRoyal,onWild,onToggle,disabled=false,pendingPurchase=null}){
  const level=campaignNextLevel(progress.clearedChapterIds);
  const balance=progress.lifetimeGold,owned=progress.ownedRoyalIds,equipped=progress.equippedRoyalIds;
  const fees=summonFees({purchasedRoyals:progress.purchasedRoyals?.filter(id=>equipped.includes(id))});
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
        {royal&&MARKET_FEES[id]&&(!has||progress.purchasedRoyals?.includes(id))&&
          <small className="royalPerk">{has?'Purchased':'Buy early'} · {id==='Q'?'2nd':'3rd'} summon {MARKET_FEES[id]}g while equipped</small>}
        {royal&&!has&&level<=ROYAL_REWARD_LEVEL[id]&&<small>Free after Lv {ROYAL_REWARD_LEVEL[id]}</small>}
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
      <p className="summonTerms">First summon free each gate. The next two cost {fees[1]} and {fees[2]} Gold from winnings. All free below {SUMMON_PROTECTION.toLocaleString('en-US')} Gold.</p>
      {ROYAL_NAMES.filter(id=>owned.includes(id)||level>=ROYAL_MARKET_LEVEL[id]).map(id=>item(id,true))}
      <h2>TACTICS <small>{wilds.length?'REPEAT BUYS COST MORE':'UNLOCK AT LEVEL 7'}</small></h2>
      {wilds.map(id=>item(id,false))}
    </div>
  </main>;
}
