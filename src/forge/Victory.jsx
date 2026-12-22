import React,{useEffect,useState,useRef} from 'react';
import {Conquer,reduced} from './Effects.jsx';
import {countFrame} from './lesson.js';
import {HEROES} from '../external/overswingEncounters.js';
import {campaignLevel} from '../external/overswingCampaign.js';
import {journeyEarnedGold} from '../external/overswingJourney.js';
import {EnemyPortrait} from '../external/OverswingEnemy.jsx';
import {opponentForLevel} from '../external/overswingEnemies.js';
import GoldAmount,{GoldCoin} from '../external/GoldCoin.jsx';
import DoomFire from '../external/DoomFire.jsx';
import chest from './strongbox.webp';
import {StoryInterlude} from '../premium/StoryInterlude.jsx';
import {storyChapter, victoryLine} from '../premium/story.js';
import {releasePendulum} from '../studio/crown.js';
import './victory.css';

function FreedClock(){
  const ref=useRef(null);
  useEffect(()=>releasePendulum(ref.current,reduced()),[]);
  return <canvas ref={ref} className="freedClock" width={941} height={1152} aria-hidden="true"/>;
}

function Hoard(){
  return <div className="hoard" aria-hidden="true">
    <DoomFire className="forgeFlame" width={128} height={48}/>
    {[0,1,2,3,4,5].map(i=><i key={i} className="smoke" style={{
      left:(i%2?77:0)+'%',animationDelay:-i*1.43+'s'
    }}/>)}
    <img src={chest} width="720" height="480" alt=""/>
    {[[28,47],[56,39],[46,29],[84,83],[15,78],[71,53]].map(([x,y],i)=>
      <i className="glint" key={x} style={{left:x+'%',top:y+'%',animationDelay:i*.79+'s'}}/>)}
    {Array.from({length:20},(_,i)=><i className="cinder" key={i} style={{
      left:(i%2?83:0)+(i*13%18)+'%',animationDelay:-i*.43+'s',
      animationDuration:2+i%5*.41+'s'
    }}/>)}
    <div className="spill">
      {Array.from({length:32},(_,i)=><i key={i} style={{
        '--dx':(i%2?1:-1)*(12+i*17%38)+'cqw',
        '--rise':-(16+i*13%18)+'cqw',
        '--wait':2.16+i*.028+'s',
        '--time':.74+i%5*.06+'s'
      }}><b><GoldCoin shine={false}/></b></i>)}
    </div>
  </div>;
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

export default function Victory({run,sound,onNew,onMenu,onHeroes}){
  const unlock=HEROES.find(h=>h.unlockLevel===run.levelNumber+1);
  const next=campaignLevel(run.levelNumber+1);
  const chapter=storyChapter(run.levelNumber);
  const chapterEnd=chapter?.last===run.levelNumber;
  const [storyOpen,setStoryOpen]=useState(false);
  if(storyOpen)return <StoryInterlude level={run.levelNumber} sound={sound}
    onContinue={next?()=>onNew(next.number):onMenu}/>;
  return <main className="forge triumph" data-victory={!next?"final":chapterEnd?"chapter":"level"}>
    <Conquer sound={sound} level={run.levelNumber}/>
    <section className="prize">
      <h1>{next?'LEVEL '+run.levelNumber+' CLEARED':'ALL LEVELS CLEARED'}</h1>
      <p className="victoryBeat">{victoryLine(run.levelNumber)}</p>
      {next?<Hoard/>:<FreedClock/>}
      <Winnings total={journeyEarnedGold(run)} sound={sound}/>
      {chapterEnd?<button className="nextRival toChapter" onClick={()=>setStoryOpen(true)}>
        <span><small>CHAPTER {chapter.numeral} · {chapter.title.toUpperCase()}</small>
          {next?'TURN THE PAGE':'SEE THE ENDING'}</span>
        <b aria-hidden="true">›</b>
      </button>:next&&<button className="nextRival" onClick={()=>onNew(next.number)}>
        <EnemyPortrait level={next.number} alt=""/>
        <span><small>NEXT · LEVEL {next.number}</small>{opponentForLevel(next.number).name}</span>
        <b aria-hidden="true">›</b>
      </button>}
      <div className="prizeLinks">
        {unlock&&onHeroes&&<button className="toMap" onClick={onHeroes}>{unlock.name.toUpperCase()} · HEROES ›</button>}
        <button className="toMap" onClick={onMenu}>LEVEL MAP</button>
      </div>
    </section>
  </main>;
}
