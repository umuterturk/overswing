import React from 'react';
import {CAMPAIGN_LEVELS,campaignNextLevel,campaignRuleLabels} from './overswingCampaign.js';
import {opponentForLevel} from './overswingEnemies.js';
import {EnemyPortrait} from './OverswingEnemy.jsx';
import './overswingCampaignMap.css';

export default function OverswingCampaignMap({progress,selected,onSelect,onStart,activeRun,pausedLevel,onExit}){
  const cleared=new Set(progress.clearedChapterIds);
  if(cleared.has('last_flame_v1'))cleared.add(CAMPAIGN_LEVELS[0].id);
  const next=campaignNextLevel([...cleared]);
  const level=CAMPAIGN_LEVELS[(activeRun?pausedLevel:selected)-1];
  const enemy=opponentForLevel(level.number);
  const replay=cleared.has(level.id);
  return <section className="trailLevels" aria-label="Choose level">
    <div className="rivalStage">
      <EnemyPortrait key={level.number} level={level.number} className="ocm-opponent-art"/>
      <div className="trailSparks" aria-hidden="true">
        {Array.from({length:18},(_,i)=><i key={i} style={{
          left:(3+i*23%95)+'%',animationDelay:(-i*.59)+'s'
        }}/>)}
      </div>
      {!activeRun&&<>
        <button type="button" onClick={()=>onSelect(selected-1)}
          disabled={selected<=1} aria-label="Previous unlocked level">‹</button>
        <button type="button" onClick={()=>onSelect(selected+1)}
          disabled={selected>=next} aria-label="Next unlocked level">›</button>
      </>}
      <div className="rivalName" aria-live="polite">
        <small>{activeRun?'PAUSED':replay?'DEFEATED':'LEVEL '+level.number} · {level.title}</small>
        <h2>{enemy.name}</h2>
        <p>{level.number===1?'Learn the swing':campaignRuleLabels(level).join(' · ')}</p>
      </div>
    </div>
    <div className="trailProgress" aria-label={'Level '+level.number+' of '+CAMPAIGN_LEVELS.length}>
      <span>LV {level.number}</span>
      {CAMPAIGN_LEVELS.map(item=><i key={item.id} className={level.id===item.id?'selected':cleared.has(item.id)?'defeated':''}/>)}
      <span>{CAMPAIGN_LEVELS.length}</span>
    </div>
    <div className="trailActions">
      <button className="trailPlay" type="button" onClick={activeRun||onStart}>
        {activeRun?'RESUME':replay?'REPLAY':'PLAY'} LEVEL {level.number} ›
      </button>
      {activeRun&&<button type="button" className="endPaused" onClick={onExit}>EXIT</button>}
    </div>
  </section>;
}
