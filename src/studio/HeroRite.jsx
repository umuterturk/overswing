import {campaignNextLevel} from '../external/overswingCampaign.js';
import React,{useState} from 'react';
import GoldAmount from '../external/GoldCoin.jsx';
import {rites} from '../premium/recruitment.js';
import {heroCost} from '../external/campaignBalance.js';
import './heroRite.css';

export default function HeroRite({scene,profile,hire,done,ready,sound,inspect}){
  const {id,title}=scene;
  const {price,power,trigger,benefit}=rites[id];
  const first=id==='warden';
  const [claimed,claim]=useState(false);
  const owned=profile?.ownedHeroIds.includes(id);
  const balance=profile?.lifetimeGold??0;
  const short=!owned&&balance<price;
  function accept(){
    if(claimed){done();return}
    if(short||!hire)return;
    if(!hire(id))return;
    claim(true);
    sound.play({type:'victory'});
  }
  return <div className="rite" data-claimed={claimed||undefined}>
    <div className="riteTitle" aria-live="polite">
      <span>{claimed?'HERO UNLOCKED':first?'YOUR FIRST HERO':owned?'HERO RECRUITED':'NEW HERO DISCOVERED'}</span>
    </div>
    {claimed&&<div className="sunder" aria-hidden="true">
      {Array.from({length:32},(_,i)=><i key={i} style={{'--arc':i*11.25+'deg','--reach':(45+(i*7)%19)+'cqw'}}/>)}
    </div>}
    <div className="cineText">
      <h1>{title.toUpperCase()}</h1>
      {first&&<div className="heroLesson">Your hero acts automatically.</div>}
      <div className="ritePower">◆　{power}　◆</div>
      <p>{trigger}{!first&&' '+heroCost[id]+' gold per run.'}</p>
      <div className="riteBenefit">{benefit}　·　{first?'Once':'Twice'} per gate</div>
    </div>
    {!inspect&&ready&&<div className="riteControls">
      {!first&&!claimed&&!owned&&<div className="riteGold">
        {short?'Need ':'Balance '}<GoldAmount value={short?price-balance:balance}/>{short?' more':''}
      </div>}
      <button className="riteBuy" disabled={short} onClick={accept}>
        {claimed?'CONTINUE ›':first?'CLAIM FREE':owned?'EQUIP':<>RECRUIT <GoldAmount value={price}/></>}
      </button>
      {!first&&!claimed&&<button className="riteLater" onClick={done}>Maybe later</button>}
    </div>}
  </div>;
}
