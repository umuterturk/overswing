import DoomFire from '../external/DoomFire.jsx';
import {OutcomeArt,Honors,RunDetails} from './Outcomes.jsx';
import React,{useEffect,useState,useRef} from 'react';
import {Conquer,reduced} from './Effects.jsx';
import {countFrame} from './lesson.js';
import {campaignLevel} from '../external/overswingCampaign.js';
import {journeyEarnedGold} from '../external/overswingJourney.js';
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
        '--wait':.63+i*.014+'s',
        '--time':.59+i%5*.04+'s'
      }}><b><GoldCoin shine={false}/></b></i>)}
    </div>
  </div></OutcomeArt>;
}

function Winnings({total,sound,returning,onSettled}){
  const [amount,setAmount]=useState(()=>reduced()?total:0);
  useEffect(()=>{
    if(returning||reduced()){setAmount(total);onSettled(true);return;}
    let frame;
    const timer=setTimeout(()=>{
      sound.play({type:'victory'});
      const start=performance.now();
      function tick(now){
        const t=(now-start)/930;
        setAmount(countFrame(0,total,t));
        if(t<1)frame=requestAnimationFrame(tick);
        else{
          sound.play({type:'bank',points:total,settlement:true});
          onSettled(true);
        }
      }
      frame=requestAnimationFrame(tick);
    },660);
    return ()=>{clearTimeout(timer);cancelAnimationFrame(frame);};
  },[total,returning,onSettled]);
  const digits=total.toLocaleString('en-US').length;
  return <div className="prizeGold" role="img" aria-label={total+' Gold earned'}
    style={{fontSize:Math.min(20,111/(digits+1))+'cqw'}}>
    <span aria-hidden="true"><GoldAmount value={amount}/></span>
  </div>;
}

// Hold the final amount for a beat, even when the phone dropped frames
// during the count. Never take away an open summary.
// The callback can change as the wallet and pending story are recorded.
function useVictoryTimer(enabled,prize,proceed){
  const latest=useRef(proceed);
  latest.current=proceed;
  useEffect(()=>{
    if(!enabled)return;
    const sheet=prize.current.querySelector('.runSheet');
    let timer;
    const schedule=()=>{
      clearTimeout(timer);
      if(document.hidden||sheet?.open)return;
      timer=setTimeout(()=>{
        if(!document.hidden&&!sheet?.open)latest.current();
      },reduced()?1600:610);
    };
    schedule();
    document.addEventListener('visibilitychange',schedule);
    sheet?.addEventListener('close',schedule);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',schedule);
      sheet?.removeEventListener('close',schedule);
    };
  },[enabled,prize]);
}

export default function Victory({run,sound,pendingStory,onReturn,returning}){
  const next=campaignLevel(run.levelNumber+1);
  const chapter=storyChapter(run.levelNumber);
  const chapterEnd=chapter?.last===run.levelNumber;
  const prize=useRef(null);
  const [reading,openStory]=useState(false);
  const [counted,setCounted]=useState(false);
  const proceed=()=>pendingStory?openStory(true):onReturn();
  useVictoryTimer(counted&&!reading&&!returning,prize,proceed);
  if(reading)return <StoryInterlude level={run.levelNumber} sound={sound} onContinue={onReturn}/>;
  return <main className="forge triumph" data-victory={!next?"final":chapterEnd?"chapter":"level"}
    onPointerDown={sound.unlock} onClick={event=>{
      if(!event.target.closest('button,dialog'))proceed();
    }}>
    <ChapterScene decorative chapter={chapter}/>
    {!returning&&<Conquer sound={sound} level={run.levelNumber}/>}
    <section className="prize" ref={prize}>
      <small className="victoryChapter">{!next?'PENDULUM KING DEFEATED':'CHAPTER '+chapter.numeral+' · '+(chapterEnd?'COMPLETE':chapter.title.toUpperCase())}</small>
      <h1>{next?'LEVEL '+run.levelNumber+' CLEARED':'ALL LEVELS CLEARED'}</h1>
      <p className="victoryBeat">{victoryLine(run.levelNumber)}</p>
      {next?<Hoard tier={resultFacts(run).tier} chapterEnd={chapterEnd}/>:<FreedClock/>}
      <Honors run={run}/>
      {!!run.bossGold&&<small>BOSS +{run.bossGold.toLocaleString('en-US')} GOLD</small>}
      <Winnings total={journeyEarnedGold(run)} sound={sound} returning={returning} onSettled={setCounted}/>
      <div className="prizeLinks">
        <RunDetails run={run}/>
        <button type="button" className={pendingStory?'toChapter':'toMap'} onClick={proceed}>
          {pendingStory?(next?'TURN THE PAGE':'SEE THE ENDING'):'LEVEL MAP'} <span aria-hidden="true">›</span>
        </button>
      </div>
    </section>
  </main>;
}
