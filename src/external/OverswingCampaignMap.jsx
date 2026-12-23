import {heroCost,stageRules,bosses} from './campaignBalance.js';
import Atmosphere from '../premium/Atmosphere.jsx';
import Insignia from '../forge/Insignia.jsx';
import React, {useEffect, useRef, useState} from 'react';
import {CAMPAIGN_LEVELS,campaignNextLevel,campaignRuleLabels} from './overswingCampaign.js';
import {opponentForLevel} from './overswingEnemies.js';
import {EnemyPortrait} from './OverswingEnemy.jsx';
import {CHAPTERS,storyChapter} from '../premium/story.js';
import {ChapterScene,StoryInterlude} from '../premium/StoryInterlude.jsx';
import './overswingCampaignMap.css';

function ChapterBook({current,frontier,cleared,onSelect,onClose,sound}) {
  const dialog = useRef(null);
  const [memory,setMemory] = useState(null);
  useEffect(()=>{
    if(!memory)return;
    sound.setAtmosphere('menu',memory.index);
    return ()=>sound.setAtmosphere('menu',current.index);
  },[memory,current.index]);
  useEffect(()=>{
    const element=dialog.current;
    element.showModal();
    return ()=>element.close();
  },[]);
  return <dialog className="chapterBook" ref={dialog} aria-label="Chapters"
    onCancel={event=>{event.preventDefault();memory?setMemory(null):onClose();}}>
    {memory?<StoryInterlude level={memory.last} sound={sound} replay onContinue={()=>setMemory(null)}/>:
      <div className="chapterPages">
        <div className="chapterTitle">
          <h2>CHAPTERS</h2>
          <button type="button" aria-label="Close chapters" onClick={onClose} autoFocus>×</button>
        </div>
        {CHAPTERS.map(chapter=>{
          const locked=chapter.first>frontier;
          if(locked)return <div key={chapter.index} className="chapterCard sealed"><Insignia kind="lock"/><small>CHAPTER {chapter.numeral} · SEALED</small></div>;
          const complete=cleared.has(CAMPAIGN_LEVELS[chapter.last-1]?.id);
          const selected=chapter.index===current.index;
          return <div className={'chapterCard'+(selected?' chosen':'')+(locked?' sealed':'')} key={chapter.index}>
            <ChapterScene chapter={chapter} decorative/>
            <button type="button" className="chapterPick" disabled={locked} aria-current={selected?'true':undefined}
              onClick={()=>{onSelect(Math.min(frontier,chapter.last));onClose();}}>
              <small>{locked?'LOCKED · ':''}LEVELS {chapter.first}–{chapter.last}</small>
              {chapter.title.toUpperCase()}
            </button>
            {complete && <button type="button" className="chapterMemory" aria-label={'Replay story of '+chapter.title}
              onClick={()=>setMemory(chapter)}><Insignia kind="chapters"/>STORY</button>}
          </div>;
        })}
      </div>}
  </dialog>;
}

export default function OverswingCampaignMap({progress,selected,onSelect,onStart,activeRun,pausedLevel,onExit,challenge,wave,sound}){
  const [book,setBook] = useState(false);
  const cleared=new Set(progress.clearedChapterIds);
  if(cleared.has('last_flame_v1'))cleared.add(CAMPAIGN_LEVELS[0].id);
  const next=campaignNextLevel([...cleared]);
  const level=CAMPAIGN_LEVELS[(activeRun?pausedLevel:selected)-1]||CAMPAIGN_LEVELS[next-1];
  const chapter=storyChapter(level.number);
  const enemy=opponentForLevel(level.number);
  const replay=cleared.has(level.id);
  const challengeName=activeRun&&(challenge==='daily'?'DAILY CHALLENGE':challenge==='endless'?'ENDLESS · WAVE '+wave:'');
  return <section className="trailLevels" aria-label="Choose level">
    <button type="button" className="trailBook" onClick={()=>setBook(true)} disabled={!!activeRun||next<7}
      aria-label={challengeName || 'Choose chapter · '+chapter.title}>
      {challengeName || <>{next>=7&&<Insignia kind="chapters"/>}{chapter.numeral} · {chapter.title.toUpperCase()}
      {!activeRun&&next>=7&&<span>CHAPTERS ›</span>}</>}
    </button>
    <div className="rivalStage">
      <ChapterScene chapter={chapter} decorative/>
      <EnemyPortrait key={level.number} level={level.number} className="ocm-opponent-art"/>
      <Atmosphere chapter={chapter.index} className="trailSparks"/>
      {!activeRun&&<>
        <button type="button" onClick={()=>onSelect(selected-1)}
          disabled={selected<=1} aria-label="Previous unlocked level">‹</button>
        <button type="button" onClick={()=>onSelect(selected+1)}
          disabled={selected>=next} aria-label="Next unlocked level">›</button>
      </>}
      <div className="rivalName" aria-live="polite">
        <small>{activeRun?'PAUSED':replay?'DEFEATED':'LEVEL '+level.number} · {level.title}</small>
        <h2>{enemy.name}</h2>
        <p>{level.number===1?'Learn the swing':bosses[level.number]?'BOSS · '+bosses[level.number][1]:campaignRuleLabels({rules:stageRules[level.number]}).join(' · ')}</p>
      </div>
    </div>
    {challengeName?<div className="challengePause">RUN PAUSED</div>:
      <div className="trailProgress" role="group" aria-label={'Level '+level.number+' of '+CAMPAIGN_LEVELS.length}>
        {CAMPAIGN_LEVELS.slice(chapter.first-1,chapter.last).map(item=>{
          const current=level.id===item.id;
          const won=cleared.has(item.id);
          const locked=item.number>next;
          return <button type="button" key={item.id} className={won?'defeated':''}
            aria-label={'Level '+item.number+(locked?', locked':won?', cleared':'')}
            aria-current={current?'step':undefined} disabled={locked||!!activeRun}
            onClick={()=>onSelect(item.number)}><span>{item.number}</span></button>;
        })}
      </div>}
    <div className="trailActions">
      <button className="trailPlay" type="button" onClick={activeRun||onStart}>
        {challengeName?'RESUME RUN':(activeRun?'RESUME':replay?'REPLAY':'PLAY')+' LEVEL '+level.number}{!activeRun&&level.number>1&&heroCost[progress.heroId]>0?(progress.lifetimeGold>=heroCost[progress.heroId]?' · '+heroCost[progress.heroId]+'G':' · WARDEN'):''} ›
      </button>
      {activeRun&&<button type="button" className="endPaused" onClick={onExit}>EXIT</button>}
    </div>
    {book&&<ChapterBook sound={sound} current={chapter} frontier={next} cleared={cleared} onSelect={onSelect} onClose={()=>setBook(false)}/>}
  </section>;
}
