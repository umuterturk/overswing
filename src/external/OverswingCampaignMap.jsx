import {heroCost,stageRules,bosses} from './campaignBalance.js';
import Atmosphere from '../premium/Atmosphere.jsx';
import Insignia from '../forge/Insignia.jsx';
import CopperPipe from "./CopperPipe.jsx";
import React, {useLayoutEffect, useEffect, useRef, useState} from 'react';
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

// Terrain coordinates in a 400-unit wide painting, from the foreground up.
const HEIGHT=867;
const worlds=[
  [[104,625],[278,532],[179,444],[289,331],[131,231],[257,116]],
  [[247,702],[112,590],[264,484],[163,363],[271,271],[206,158]],
  [[157,724],[265,573],[117,454],[254,343],[148,251],[275,153]],
  [[131,734],[257,568],[143,422],[290,312],[194,224],[306,134]],
  [[254,733],[135,589],[274,458],[135,355],[264,270],[198,155]]
];
const paintings=import.meta.glob('./journey-art/*.webp',{eager:true,import:'default'});

function Route({chapter,level,next,cleared,onSelect,activeRun,animate,restored,challenge}){
  const viewport=useRef(null);
  const points=worlds[chapter.index];
  const selected=level.number-chapter.first;
  // Daily rivals can come from worlds still locked in the campaign.
  const reached=challenge?selected:Math.max(0,Math.min(5,next-chapter.first));
  const fog=points[reached][1]-60;
  useLayoutEffect(()=>{
    const el=viewport.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const offset=i=>Math.max(0,(points[i][1]+144)*el.clientWidth/400-el.clientHeight*.63);
    function align(){el.scrollTop=offset(selected);}
    let frame;
    if(animate && selected && !motion.matches){
      const start=performance.now();
      const from=offset(selected-1),to=offset(selected);
      const move=time=>{
        const t=Math.max(0,Math.min(1,(time-start)/1050));
        el.scrollTop=from+(to-from)*t*t*(3-2*t);
        if(t<1&&!motion.matches)frame=requestAnimationFrame(move);
        else align();
      };
      move(start);
    }else align();
    const stop=()=>cancelAnimationFrame(frame);
    el.addEventListener('pointerdown',stop);
    el.addEventListener('wheel',stop);
    window.addEventListener('resize',align);
    return ()=>{
      stop();
      el.removeEventListener('pointerdown',stop);
      el.removeEventListener('wheel',stop);
      window.removeEventListener('resize',align);
    };
  },[points,selected,animate]);
  const image=restored?6:chapter.index+1;
  return <div className="routeViewport" ref={viewport} style={{'--painting':'url('+paintings['./journey-art/'+image+'.webp']+')'}}>
    <div className={'trailProgress'+(animate?' arriving':'')} role="group" aria-label={'Level '+level.number+' of '+CAMPAIGN_LEVELS.length}>
      <img className="worldArt" src={paintings['./journey-art/'+image+'.webp']} alt="" draggable={false}/>
      <CopperPipe points={points} height={HEIGHT} reached={reached} animate={animate}/>
      {reached<5&&<div className="routeFog" style={{height:fog/HEIGHT*100+'%'}}/>}
      <Atmosphere chapter={chapter.index} className="trailSparks"/>
      {CAMPAIGN_LEVELS.slice(chapter.first-1,chapter.last).map((item,i)=>{
        const current=level.id===item.id;
        if(challenge&&!current)return null;
        const won=!challenge&&cleared.has(item.id);
        const locked=!challenge&&item.number>next;
        const boss=!!bosses[item.number];
        const [x,y]=points[i];
        return <button type="button" key={item.id}
          style={{left:x/4+'%',top:y/HEIGHT*100+'%'}}
          className={[won?'defeated':'',boss?'sentinel':'',locked?'sealed':''].join(' ')}
          aria-label={'Level '+item.number+(boss?', boss':'')+(locked?', locked':won?', cleared':'')}
          aria-current={current?'step':undefined} disabled={locked||!!activeRun}
          onClick={()=>onSelect(item.number)}>
          {current?<EnemyPortrait level={item.number} className="ocm-opponent-art" alt=""/>:
            boss&&locked&&item.number-next<=2?<EnemyPortrait level={item.number} className="apparition" alt=""/>:null}
          <span>{locked&&!boss?<Insignia kind="lock"/>:item.number}</span>
        </button>;
      })}
    </div>
  </div>;
}

function GateMarkers({gate}){
  return <div className="routeGates" role="img" aria-label={'Gate '+gate+' of 3'}>
    {[1,2,3].map(n=><i key={n} className={n<=gate?'burning':''}/>)}
  </div>;
}

export default function OverswingCampaignMap({arrival,gateIndex,progress,selected,onSelect,onStart,activeRun,pausedLevel,onExit,challenge,wave,sound}){
  const [book,setBook] = useState(false);
  const cleared=new Set(progress.clearedChapterIds);
  if(cleared.has('last_flame_v1'))cleared.add(CAMPAIGN_LEVELS[0].id);
  const next=campaignNextLevel([...cleared]);
  const level=CAMPAIGN_LEVELS[(activeRun?pausedLevel:selected)-1]||CAMPAIGN_LEVELS[next-1];
  const chapter=storyChapter(level.number);
  const enemy=opponentForLevel(level.number);
  const replay=cleared.has(level.id);
  const challengeName=activeRun&&(challenge==='daily'?'DAILY CHALLENGE':challenge==='endless'?'ENDLESS · WAVE '+wave:'');
  const restored=chapter.index===0&&cleared.has(CAMPAIGN_LEVELS.at(-1).id);
  const rule=level.number===1?'Learn the swing':bosses[level.number]?.[1]||
    campaignRuleLabels({rules:stageRules[level.number]}).join(' · ').replace(/LIMIT ←(\d+)→/,'Swing limit ±$1');
  return <section className="trailLevels" aria-label="Choose level">
    <Route chapter={chapter} level={level} next={next} cleared={cleared} onSelect={onSelect}
      activeRun={activeRun} challenge={challengeName} animate={arrival===level.number} restored={restored}/>
    <button type="button" className="trailBook" onClick={()=>setBook(true)} disabled={!!activeRun||next<7}
      aria-label={challengeName || 'Choose chapter · '+chapter.title}>
      <small>{challengeName||'CHAPTER '+chapter.numeral}</small>
      {chapter.title.toUpperCase()}
      {!activeRun&&next>=7&&<Insignia kind="chapters"/>}
    </button>
    <div className="rivalName" aria-live="polite">
      <h2>{enemy.name}</h2>
      <GateMarkers gate={activeRun?1+(gateIndex||0):replay?3:1}/>
      <p>{challengeName?'RUN PAUSED':rule}</p>
    </div>
    <div className="trailActions">
      <button className="trailPlay" type="button" onClick={activeRun||onStart}>
        {challengeName?'RESUME RUN':(activeRun?'RESUME':replay?'REPLAY':'PLAY')+' LEVEL '+level.number}{!activeRun&&level.number>1&&heroCost[progress.heroId]>0?(progress.lifetimeGold>=heroCost[progress.heroId]?' · '+heroCost[progress.heroId]+'G':' · WARDEN'):''} ›
      </button>
      {activeRun&&<button type="button" className="endPaused" onClick={onExit}>EXIT</button>}
    </div>
    {book&&<ChapterBook sound={sound} current={chapter} frontier={next} cleared={cleared} onSelect={onSelect} onClose={()=>setBook(false)}/>}
  </section>;
}
