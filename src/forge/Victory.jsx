import React,{useEffect,useState} from 'react';
import {Conquer,reduced} from './Effects.jsx';
import {Score} from './Scoring.jsx';
import {campaignLevel} from '../external/overswingCampaign.js';
import {journeyEarnedGold} from '../external/overswingJourney.js';
import {opponentForLevel} from '../external/overswingEnemies.js';
import {EnemyPortrait} from '../external/OverswingEnemy.jsx';
import './victory.css';

function Cup(){
  return <div className="cup" aria-hidden="true">
    <svg viewBox="0 0 64 54" shapeRendering="crispEdges">
      <defs>
        <linearGradient id="brass">
          <stop stopColor="#bf4d09"/><stop offset=".22" stopColor="#ffc12c"/>
          <stop offset=".37" stopColor="#fff6a5"/><stop offset=".56" stopColor="#ffcb28"/>
          <stop offset=".8" stopColor="#ed700a"/><stop offset="1" stopColor="#ffda48"/>
        </linearGradient>
        <path id="ear" d="M17 8H4V19H7V23H11V26H21" fill="none" strokeWidth="4"/>
      </defs>
      <g stroke="#feab1d"><use href="#ear"/><use href="#ear" transform="translate(64) scale(-1 1)"/></g>
      <path fill="url(#brass)" stroke="#822805" d="M14 4H50V18H48V25H45V29H41V32H36V41H41V44H23V41H28V32H23V29H19V25H16V18H14Z"/>
      <path fill="#fff5a1" d="M11 2H53V6H11ZM17 9H20V20H17ZM19 45H45V48H19Z"/>
      <path fill="#db690a" d="M11 6H53V8H11ZM26 34H38V37H26Z"/>
      <path fill="#541a13" stroke="#ffa518" strokeWidth="2" d="M18 46H46V52H18Z"/>
      <path fill="#ffd565" d="M26 48H38V50H26Z"/>
      <path fill="#a03307" d="M32 10L41 19L32 28L23 19Z"/>
      <path fill="#ff5530" d="M32 12L39 19L32 26L25 19Z"/>
      <path fill="#ffdf84" d="M32 12V19H25Z"/>
    </svg>
  </div>;
}
export default function Victory({run,sound,onNew,onMenu}){
  const next=campaignLevel(run.levelNumber+1);
  const [ready,setReady]=useState(reduced);
  useEffect(()=>{
    if(ready)return;
    const timer=setTimeout(()=>{setReady(true);sound.play({type:'victory'});},2220);
    return ()=>clearTimeout(timer);
  },[ready]);
  return <main className="forge triumph">
    <Conquer sound={sound} level={run.levelNumber}/>
    <section className="prize">
      <div className="stars" aria-label="Three gates cleared">
        {[0,1,2].map(i=><svg key={i} style={{'--i':i}} viewBox="0 0 32 32" aria-hidden="true">
          <path fill="#ffbf22" stroke="#ffed92" strokeWidth="2" d="M16 2L20 11L30 12L22 19L25 29L16 24L7 29L10 19L2 12L12 11Z"/>
          <path fill="#f38209" d="M16 16L29 12L22 19L25 28L16 24L7 28Z"/>
        </svg>)}
      </div>
      <Cup/>
      <h1>{next?'LEVEL '+run.levelNumber+' CLEARED':'ALL LEVELS CLEARED'}</h1>
      <div className="prizeGold"><Score gold value={ready?journeyEarnedGold(run):0} emphasis/></div>
      {next&&<button className="nextRival" onClick={()=>onNew(next.number)}>
        <EnemyPortrait level={next.number} alt=""/>
        <span><small>NEXT · LEVEL {next.number}</small>{opponentForLevel(next.number).name}</span>
        <b aria-hidden="true">›</b>
      </button>}
      <button className="toMap" onClick={onMenu}>LEVEL MAP</button>
    </section>
  </main>;
}
