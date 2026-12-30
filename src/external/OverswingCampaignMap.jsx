import {heroCost,bosses} from './campaignBalance.js';
import Atmosphere from '../premium/Atmosphere.jsx';
import Insignia from '../forge/Insignia.jsx';
import CopperPipe,{preparePipe} from "./CopperPipe.jsx";
import React, {useLayoutEffect, useEffect, useRef, useState} from 'react';
import {CAMPAIGN_LEVELS,campaignNextLevel} from './overswingCampaign.js';
import {opponentForLevel} from './overswingEnemies.js';
import {EnemyPortrait,enemyArtUrl} from './OverswingEnemy.jsx';
import {Conquest,Entrance} from './RouteEffects.jsx';
import {CHAPTERS,storyChapter} from '../premium/story.js';
import {ChapterScene,StoryInterlude} from '../premium/StoryInterlude.jsx';
import BossCard from '../premium/BossCard.jsx';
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

export function prepareReturnRoute(level){
  const chapter=storyChapter(level);
  const next=storyChapter(level+1);
  function prepare(region,station){
    const art=new Image();
    art.src=paintings['./journey-art/'+(region.index+1)+'.webp'];
    return preparePipe(worlds[region.index],HEIGHT,station);
  }
  const prev=prepare(chapter,level-chapter.first);
  const upcoming=next&&next.index!==chapter.index?prepare(next,-1):null;
  if(next){
    const rival=new Image();
    rival.src=enemyArtUrl(level+1);
  }
  return ()=>{prev();upcoming?.();};
}

function Route({chapter,level,next,cleared,onSelect,activeRun,arrival,restored,challenge,sound,departing=false}){
  const viewport=useRef(null);
  const points=worlds[chapter.index];
  const selected=level.number-chapter.first;
  const animate=arrival===level.number;
  const waiting=arrival==='ember'||arrival==='stamp';
  const source=departing?selected:selected-1;
  const focus=points[source]||points[selected];
  // Daily rivals can come from worlds still locked in the campaign.
  const reached=challenge?selected:Math.max(0,Math.min(5,next-chapter.first));
  const fog=points[reached][1]-60;
  useLayoutEffect(()=>{
    const el=viewport.current;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const offset=i=>Math.max(0,(points[i][1]+144)*el.clientWidth/400-el.clientHeight*(next >= 7 ? .54 : .59));
    // On a chapter boundary, start at the foot of the new pipe. Clamp
    // scroll targets before interpolation so the camera never stalls.
    const cap=y=>Math.min(el.scrollHeight-el.clientHeight,y);
    const from=cap(source>=0?offset(source):offset(0)+el.clientWidth*.23);
    const to=cap(offset(selected));
    function align(){el.scrollTop=waiting?from:cap(offset(selected));}
    let frame;
    if(animate && !motion.matches){
      const start=performance.now();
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
  },[points,selected,source,animate,waiting,next]);
  const image=restored?6:chapter.index+1;
  return <div className={'routeViewport'+(departing?' departing':'')} aria-hidden={departing||undefined} ref={viewport} style={{'--painting':'url('+paintings['./journey-art/'+image+'.webp']+')'}}>
    <div className={'trailProgress'+(animate?' arriving':waiting?' awaitingEmber':'')}
      style={{transformOrigin:focus[0]/4+'% '+focus[1]/HEIGHT*100+'%'}}
      role="group" aria-label={'Level '+level.number+' of '+CAMPAIGN_LEVELS.length}>
      <img className="worldArt" src={paintings['./journey-art/'+image+'.webp']} alt="" draggable={false}/>
      <CopperPipe points={points} height={HEIGHT} reached={waiting?source:reached} animate={animate}/>
      {reached<5&&<div className="routeFog" style={{height:fog/HEIGHT*100+'%'}}/>}
      <Atmosphere chapter={chapter.index} className="trailSparks"/>
      {CAMPAIGN_LEVELS.slice(chapter.first-1,chapter.last).map((item,i)=>{
        const current=!departing&&level.id===item.id;
        const conquering=waiting&&i===source;
        if(challenge&&!current)return null;
        const won=!challenge&&cleared.has(item.id);
        const locked=!challenge&&item.number>next;
        const boss=!!bosses[item.number];
        const disabled=locked||!!challenge||(!!activeRun&&!current);
        const [x,y]=points[i];
        return <button type="button" key={item.id}
          style={{left:x/4+'%',top:y/HEIGHT*100+'%'}}
          className={[won?'defeated':'',conquering?'conquering':'',boss?'sentinel':'',locked?'sealed':''].join(' ')}
          aria-label={'Level '+item.number+(boss?', boss':'')+(locked?', locked':won?', cleared':'')+
            (disabled?'':', '+opponentForLevel(item.number).name+', view boss story')}
          aria-haspopup={disabled?undefined:'dialog'}
          aria-current={current?'step':undefined} disabled={disabled}
          onClick={()=>onSelect(item.number)}>
          {conquering&&<Conquest level={item.number} sound={sound} pending={arrival==='ember'}/>}
          {current&&animate&&<Entrance level={item.number} sound={sound}/>}
          {current?<EnemyPortrait level={item.number} className="ocm-opponent-art" alt=""/>:
            boss&&locked&&item.number-next<=2?<EnemyPortrait level={item.number} className="apparition" alt=""/>:null}
          {current&&<b className="rivalName" aria-live="polite">{opponentForLevel(item.number).name}</b>}
          {current&&!disabled&&<i className="storySeal" aria-hidden="true"><Insignia kind="chapters"/></i>}
          <span>{locked&&!boss?<Insignia kind="lock"/>:item.number}</span>
        </button>;
      })}
    </div>
  </div>;
}

function ActionLabel({title,detail}){
  return <span className="campaignAction">
    {title}{detail&&<> <small>{detail}</small></>}
    <span aria-hidden="true">›</span>
  </span>;
}

export default function OverswingCampaignMap({arrival,progress,selected,onSelect,onStart,activeRun,pausedLevel,onExit,challenge,wave,sound,bossLevel,onBoss}){
  const [book,setBook] = useState(false);
  const cleared=new Set(progress.clearedChapterIds);
  if(cleared.has('last_flame_v1'))cleared.add(CAMPAIGN_LEVELS[0].id);
  const next=campaignNextLevel([...cleared]);
  const level=CAMPAIGN_LEVELS[(activeRun?pausedLevel:selected)-1]||CAMPAIGN_LEVELS[next-1];
  const chapter=storyChapter(level.number);
  const challengeName=activeRun&&(challenge==='daily'?'DAILY TRIAL':challenge==='endless'?'ENDLESS · WAVE '+wave:'');
  const restored=chapter.index===0&&cleared.has(CAMPAIGN_LEVELS.at(-1).id);
  const inspected=CAMPAIGN_LEVELS[bossLevel-1];
  const crossing=chapter.index>0&&level.number===chapter.first&&
    (arrival==='ember'||arrival==='stamp'||arrival===level.number);
  function playLabel(item){
    if(challengeName)return <ActionLabel title={challenge==='daily'?'RESUME DAILY TRIAL':'RESUME ENDLESS'}/>;
    const stage='LEVEL '+item.number;
    if(activeRun)return <ActionLabel title="RESUME CAMPAIGN" detail={stage}/>;
    const fee=item.number>1?heroCost[progress.heroId]:0;
    const cost=fee?(progress.lifetimeGold>=fee?fee+'G':'WARDEN'):'';
    if(cleared.has(item.id))return <ActionLabel title={'REPLAY '+stage} detail={cost}/>;
    return <ActionLabel title={item.number===1?'START CAMPAIGN':'CONTINUE CAMPAIGN'}
      detail={cost?stage+' · '+cost:stage}/>;
  }
  function inspect(number){
    sound.play({type:'dealCard'});
    onBoss(number);
  }
  return <section className="trailLevels" aria-label="Choose level">
    <Route chapter={chapter} level={level} next={next} cleared={cleared} onSelect={inspect}
      activeRun={activeRun} challenge={challengeName} arrival={arrival} restored={restored} sound={sound}/>
    {crossing&&<Route departing chapter={CHAPTERS[chapter.index-1]} level={CAMPAIGN_LEVELS[level.number-2]}
      next={next} cleared={cleared} arrival={arrival} sound={sound}/>}
    <button type="button" className="trailBook" onClick={()=>setBook(true)} disabled={!!activeRun||next<7}
      aria-label={challengeName || 'Choose chapter · '+chapter.title}>
      <small>{challengeName||'CHAPTER '+chapter.numeral}</small>
      {chapter.title.toUpperCase()}

    </button>
    <div className="trailActions">
      <button className="trailPlay" type="button" onClick={activeRun||(()=>onStart(level.number))}>
        {playLabel(level)}
      </button>
      {activeRun&&<button type="button" className="endPaused" onClick={onExit}>EXIT</button>}
    </div>
    {book&&<ChapterBook sound={sound} current={chapter} frontier={next} cleared={cleared} onSelect={onSelect} onClose={()=>setBook(false)}/>}
    {inspected&&<BossCard level={inspected.number} label={playLabel(inspected)}
      onClose={()=>onBoss(null)} onPlay={()=>{
        onBoss(null);
        if(activeRun)activeRun();
        else onStart(inspected.number);
      }}/>}
  </section>;
}
