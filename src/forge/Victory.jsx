import DoomFire from '../external/DoomFire.jsx';
import {OutcomeArt,Honors,RunDetails} from './Outcomes.jsx';
import React,{useEffect,useState,useRef} from 'react';
import {Conquer,reduced} from './Effects.jsx';
import {countFrame} from './lesson.js';
import {HEROES} from '../external/overswingEncounters.js';
import {campaignLevel} from '../external/overswingCampaign.js';
import {heroCost} from '../external/campaignBalance.js';
import {journeyEarnedGold} from '../external/overswingJourney.js';
import {EnemyPortrait} from '../external/OverswingEnemy.jsx';
import {opponentForLevel} from '../external/overswingEnemies.js';
import GoldAmount,{GoldCoin} from '../external/GoldCoin.jsx';
import {resultFacts} from './results.js';
import {ChapterScene,StoryInterlude} from '../premium/StoryInterlude.jsx';
import {storyChapter, victoryLine} from '../premium/story.js';
import {releasePendulum} from '../studio/crown.js';
import './victory.css';

function FreedClock(){
  const ref=useRef(null);
  useEffect(()=>releasePendulum(ref.current,reduced()),[]);
  return <canvas ref={ref} className="freedClock" width={941} height={1152} aria-hidden="true"/>;
}

function Hoard({tier,chapterEnd}){
  return <OutcomeArt scene="treasure">
    <div className="hoard">
    <DoomFire className="forgeFlame" width={128} height={48}/>
    {[[28,47],[56,39],[46,29],[84,83],[15,78],[71,53]].map(([x,y],i)=>
      <i className="glint" key={x} style={{left:x+'%',top:y+'%',animationDelay:i*.79+'s'}}/>)}
    {Array.from({length:20},(_,i)=><i className="cinder" key={i} style={{
      left:(i%2?83:0)+(i*13%18)+'%',animationDelay:-i*.43+'s',
      animationDuration:2+i%5*.41+'s'
    }}/>)}
    <div className="spill">
      {Array.from({length:chapterEnd?42:10+tier*6},(_,i)=><i key={i} style={{
        '--dx':(i%2?1:-1)*(12+i*17%38)+'cqw',
        '--rise':-(16+i*13%18)+'cqw',
        '--wait':2.16+i*.028+'s',
        '--time':.74+i%5*.06+'s'
      }}><b><GoldCoin shine={false}/></b></i>)}
    </div>
  </div></OutcomeArt>;
}

function Winnings({total,sound}){
  const [amount,setAmount]=useState(()=>reduced()?total:0);
  useEffect(()=>{
    if(reduced()){setAmount(total);return;}
    let frame;
    const timer=setTimeout(()=>{
      sound.play({type:'victory'});
      const start=performance.now();
      function tick(now){
        const t=(now-start)/1550;
        setAmount(countFrame(0,total,t));
        if(t<1)frame=requestAnimationFrame(tick);
        else sound.play({type:'bank',points:total,settlement:true});
      }
      frame=requestAnimationFrame(tick);
    },2200);
    return ()=>{clearTimeout(timer);cancelAnimationFrame(frame);};
  },[total]);
  const digits=total.toLocaleString('en-US').length;
  return <div className="prizeGold" role="img" aria-label={total+' Gold earned'}
    style={{fontSize:Math.min(20,111/(digits+1))+'cqw'}}>
    <span aria-hidden="true"><GoldAmount value={amount}/></span>
  </div>;
}

// The gold count resolves at 3.75s. Leave it visible before dissolving
// into the story. Never take a summary or a backgrounded screen away.
function useStoryTimer(enabled,prize,open){
  useEffect(()=>{
    if(!enabled)return;
    const sheet=prize.current.querySelector('.runSheet');
    let timer;
    const schedule=()=>{
      clearTimeout(timer);
      if(document.hidden||sheet?.open)return;
      timer=setTimeout(()=>{
        if(!document.hidden&&!sheet?.open)open('auto');
      },reduced()?1600:4600);
    };
    schedule();
    document.addEventListener('visibilitychange',schedule);
    sheet?.addEventListener('close',schedule);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',schedule);
      sheet?.removeEventListener('close',schedule);
    };
  },[enabled,prize,open]);
}

export default function Victory({run,sound,onNew,onMenu,onHeroes,pendingStory,onHomecoming}){
  const unlock=HEROES.find(h=>h.unlockLevel===run.levelNumber+1);
  const next=campaignLevel(run.levelNumber+1);
  const chapter=storyChapter(run.levelNumber);
  const chapterEnd=chapter?.last===run.levelNumber;
  const prize=useRef(null);
  const [destination,openStory]=useState(null);
  useStoryTimer(pendingStory&&!destination,prize,openStory);
  const fee=next&&run.balance71?heroCost[run.heroId]||0:0;
  const proceed=()=>next?onNew(next.number):onMenu();
  if(destination){
    const prologue=run.levelNumber===1;
    const toMap=destination==='map'||!next;
    return <StoryInterlude level={run.levelNumber} sound={sound}
      onContinue={toMap?onMenu:proceed} toMap={toMap} fee={toMap||prologue?0:fee}
      onHomecoming={onHomecoming}
      onSkip={prologue||toMap||fee||destination==='auto'?onMenu:proceed}
      onMap={toMap?null:onMenu}/>;
  }
  return <main className="forge triumph" data-victory={!next?"final":chapterEnd?"chapter":"level"}>
    <ChapterScene decorative chapter={chapter}/>
    <Conquer sound={sound} level={run.levelNumber}/>
    <section className="prize" ref={prize}>
      <small className="victoryChapter">{!next?'PENDULUM KING DEFEATED':'CHAPTER '+chapter.numeral+' · '+(chapterEnd?'COMPLETE':chapter.title.toUpperCase())}</small>
      <h1>{next?'LEVEL '+run.levelNumber+' CLEARED':'ALL LEVELS CLEARED'}</h1>
      <p className="victoryBeat">{victoryLine(run.levelNumber)}</p>
      {next?<Hoard tier={resultFacts(run).tier} chapterEnd={chapterEnd}/>:<FreedClock/>}
      <Honors run={run}/>
      {!!run.bossGold&&<small>BOSS +{run.bossGold.toLocaleString('en-US')} GOLD</small>}
      <Winnings total={journeyEarnedGold(run)} sound={sound}/>
      {pendingStory?<button className="nextRival toChapter" onClick={()=>openStory('next')}>
        <span><small>CHAPTER {chapter.numeral} · {chapter.title.toUpperCase()}</small>
          {next?'TURN THE PAGE':'SEE THE ENDING'}</span>
        <b aria-hidden="true">›</b>
      </button>:!next?<button className="nextRival toChapter" onClick={()=>openStory('map')}>SEE THE ENDING</button>:
        <button className="nextRival" onClick={proceed}>
        <EnemyPortrait level={next.number} alt=""/>
        <span><small>NEXT · LEVEL {next.number}{run.balance71&&heroCost[run.heroId]>0?' · '+heroCost[run.heroId]+'G':''}</small>{opponentForLevel(next.number).name}</span>
        <b aria-hidden="true">›</b>
      </button>}
      <div className="prizeLinks">
        {unlock&&onHeroes&&<button className="toMap" onClick={onHeroes}>{unlock.name.toUpperCase()} · HEROES ›</button>}
        <RunDetails run={run}/>
        <button className="toMap" onClick={pendingStory?()=>openStory('map'):onMenu}>LEVEL MAP</button>
      </div>
    </section>
  </main>;
}
