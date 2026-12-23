import {stageRules,bosses,missionFor,missions,gateGold,bonus} from './campaignBalance.js';
import {bossConfig} from './overswingCurses.js';
import React from 'react';
import {EnemyPortrait} from './OverswingEnemy.jsx';
import {opponentForLevel} from './overswingEnemies.js';
import {campaignLevel,campaignRuleLabels} from './overswingCampaign.js';
import {comboLevel,goalFactor} from './overswingCombos.js';
import {bossFor,encounterDescription} from './overswingEncounters.js';
import {LAST_FLAME_RELICS} from './overswingJourneyContent.js';
import {journeyRelicPrice,journeyGateGoal,journeyGoldBalance,journeyRerollPrice} from './overswingJourney.js';
import GoldAmount from './GoldCoin.jsx';
import RelicArt from '../premium/RelicArt.jsx';
import {linkedRelic} from './relicLinks.js';
import './overswingGateBriefing.css';

function RelicEffect({description}){
  return <span className="draft-effect">{description.split(/([+−×]?\d+(?:[.,]\d+)?%?)/g)
    .map((part,i)=>i%2?<strong key={i}>{part}</strong>:part)}</span>;
}

export default function OverswingGateBriefing({run,ready=true,onMission,onBuy,onSkip,onReroll,onBack,pendingPurchase=null,embedded=false}){
  const level=run.balance71?{...campaignLevel(run.levelNumber),rules:stageRules[run.levelNumber]}:campaignLevel(run.levelNumber),enemy=opponentForLevel(run.levelNumber);
  const gateIndex=run.shopForGate??run.encounterIndex+1;
  const mission=missionFor(run);
  const rule=run.balance71&&gateIndex===2&&bosses[level.number];
  const boss=!run.balance71&&gateIndex===2&&bossFor(level.number);
  const balance=journeyGoldBalance(run),price=journeyRerollPrice(run);
  const shopping=run.offeredRelicIds.length>0;
  const repeated=run.awards?.includes(gateIndex);
  const panel=<div className={'og-panel forge-draft'+(ready?' og-panel-visible':'')} aria-label={shopping?'Rules and relics':'Gate rules'}>
    <div className="draft-brief">
      <div className="og-rules">
        <strong>TARGET {run.balance71||comboLevel(run)?'✦ '+journeyGateGoal(run,gateIndex):<GoldAmount value={journeyGateGoal(run,gateIndex)}/>}</strong>
        <div className="draft-limits">{campaignRuleLabels(level,bossConfig(run,gateIndex)).map(label=><span key={label}>{label}</span>)}</div>
      </div>
      {rule&&<p><b>BOSS</b> · {rule[1]}</p>}
      {run.balance71&&<small>{repeated?'REPLAY · UP TO '+Math.round(gateGold(level.number,gateIndex)/4)+'G BACK ON COSTS':'WIN +'+gateGold(level.number,gateIndex)+'G'+(rule?' · BOSS +'+bonus[level.number/5]+'G':'')}</small>}
      {mission&&<button type="button" className="bonusTask" aria-pressed={!!run.mission} onClick={onMission}>{run.mission?'✓':'OPTIONAL'} · {missions[mission][0]} · {missions[mission][1]}</button>}
      {!run.wonTask&&run.rebate&&shopping&&<small>HALF-PRICE RELIC</small>}
      {run.wonTask&&<small>CHALLENGE WON · {missions[run.wonTask][1]}</small>}
      {boss&&<p><b>{boss.name}</b> · {encounterDescription(boss,goalFactor(comboLevel(run),gateIndex))}</p>}
    </div>
    {shopping&&<>
      <div className="draft-heading">
        <h3>{run.offeredRelicIds.length===1?'CLAIM A RELIC':'CHOOSE A RELIC'}</h3>
        {run.relicIds.length>0?<div className="draft-equipped" aria-label="Equipped relics">
          {run.relicIds.map(id=><span key={id} role="img" aria-label={LAST_FLAME_RELICS[id].title}>
            <RelicArt id={id}/>
          </span>)}
        </div>:<small>{run.balance71&&level.number>3?'LASTS THIS RUN':'FREE · LASTS THIS RUN'}</small>}
      </div>
      <div className="draft-cards" data-count={run.offeredRelicIds.length} aria-live="polite" key={run.rerollCount||0}>
        {run.offeredRelicIds.map((id,index)=>{
          const cost=journeyRelicPrice(run,id);
          const relic=LAST_FLAME_RELICS[id], pair=linkedRelic(id,run.relicIds);
          return <button type="button" key={id} className="draft-pick" data-rarity={relic.rarity}
            data-set={comboLevel(run)&&pair?.complete||undefined}
            data-long={relic.title.length>18||undefined} style={{'--order':index}} disabled={!!pendingPurchase||cost>balance} onClick={e=>onBuy(id,e.currentTarget)}
            aria-label={'Equip '+relic.title+' for '+cost+' gold. '+relic.rarity+'. '+relic.description+
              (pair?' Pairs with '+LAST_FLAME_RELICS[pair.link].title+'.':'')+' Enter gate '+(gateIndex+1)}>
            <span className="draft-medallion"><RelicArt id={id}/></span>
            <span className="draft-info">
              <span className="draft-line"><strong>{relic.title}</strong><small>{cost?<GoldAmount value={cost}/>:relic.rarity}</small></span>
              <RelicEffect description={relic.description}/>
              {pair&&<span className="draft-link" data-complete={pair.complete||undefined}><i><RelicArt id={pair.link}/></i>
                {pair.hint}</span>}
              {run.offeredRelicIds.length===1&&<span className="draft-claim">{cost?cost>balance?'NEED GOLD':'EQUIP ›':'TAKE FOR FREE ›'}</span>}
            </span>
          </button>;
        })}
      </div>
    </>}
    <div className="draft-actions">
      {(price>0||shopping)&&<strong data-oj-treasury><GoldAmount value={balance}/></strong>}
      {price>0&&<>
        <button type="button" className="og-buy" disabled={!!pendingPurchase||(!run.refresh&&price>balance)}
          aria-label={'Reroll relics for '+(run.refresh?0:price)+' Gold, '+(2-(run.rerollCount||0))+' rerolls left'}
          onClick={e=>onReroll(e.currentTarget)}>
          {pendingPurchase?'FORGING…':<>REROLL {run.refresh?'FREE':<GoldAmount value={price}/>}</>}
        </button>
      </>}
      <button type="button" className="og-fight" onClick={onSkip} disabled={!!pendingPurchase}
        aria-label={shopping?'Skip this relic and enter gate '+(gateIndex+1):'Enter gate '+(gateIndex+1)}>
        {shopping?'SKIP ›':'ENTER GATE '+(gateIndex+1)+' ›'}
      </button>
    </div>
  </div>;
  if(embedded)return panel;
  return <main className="oj-shell og-briefing">
    <button type="button" className="oj-back og-back" onClick={onBack} disabled={!!pendingPurchase}>‹ MAP</button>
    <div className="og-portrait">
      <EnemyPortrait level={run.levelNumber} alt=""/>
      <div className="og-portrait-shade"/>
      <div className="og-caption">
        <small>LEVEL {run.levelNumber} · GATE {gateIndex+1}/3</small>
        <h2>{enemy.name}</h2>
      </div>
    </div>
    {panel}
  </main>;
}
