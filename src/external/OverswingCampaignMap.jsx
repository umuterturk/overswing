import React, {useEffect, useRef, useState} from 'react';
import {CAMPAIGN_LEVELS,campaignNextLevel,campaignRuleLabels} from './overswingCampaign.js';
import {opponentForLevel} from './overswingEnemies.js';
import {EnemyPortrait} from './OverswingEnemy.jsx';
import {CHAPTERS,storyChapter} from '../premium/story.js';
import {ChapterScene,StoryInterlude} from '../premium/StoryInterlude.jsx';
import './overswingCampaignMap.css';

function BookMark() {
  return <svg viewBox="0 0 28 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 21Q8 17 2 19V4Q7 2 14 6Q21 2 26 4V19Q20 17 14 21ZM14 6V21"/>
    <path d="M5 8Q8 7 11 9M5 12Q8 11 11 13M17 9Q20 7 23 8M17 13Q20 11 23 12"/>
  </svg>;
}

function ChapterBook({current,frontier,cleared,onSelect,onClose,sound}) {
  const dialog = useRef(null);
  const [memory,setMemory] = useState(null);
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
          if(locked)return <div key={chapter.index} className="chapterCard sealed"><small>CHAPTER {chapter.numeral} · SEALED</small></div>;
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
              onClick={()=>setMemory(chapter)}><BookMark/>STORY</button>}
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
      {challengeName || <>{next>=7&&<BookMark/>}{chapter.numeral} · {chapter.title.toUpperCase()}
      {!activeRun&&next>=7&&<span>CHAPTERS ›</span>}</>}
    </button>
    <div className="rivalStage">
      <ChapterScene chapter={chapter} decorative/>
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
        {challengeName?'RESUME RUN':(activeRun?'RESUME':replay?'REPLAY':'PLAY')+' LEVEL '+level.number} ›
      </button>
      {activeRun&&<button type="button" className="endPaused" onClick={onExit}>EXIT</button>}
    </div>
    {book&&<ChapterBook sound={sound} current={chapter} frontier={next} cleared={cleared} onSelect={onSelect} onClose={()=>setBook(false)}/>}
  </section>;
}
