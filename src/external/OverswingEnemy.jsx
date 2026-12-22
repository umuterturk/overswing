import React from 'react';
import {opponentForLevel} from './overswingEnemies.js';
import {ChapterScene} from '../premium/StoryInterlude.jsx';
import {storyChapter} from '../premium/story.js';
import './overswingEnemy.css';
// Vite builds for GitHub Pages with base='./'. Resolve images against the
// DOCUMENT, not against the generated stylesheet in /assets/. An inline CSS
// var(url('./enemies/...')) otherwise points to /assets/enemies (404).
export function enemyArtUrl(level){
  const relative=(import.meta.env?.BASE_URL||'./')+opponentForLevel(level).art;
  return typeof document==='undefined'?relative:new URL(relative,document.baseURI).href;
}
export function enemyFallbackUrl(){
  const relative=(import.meta.env?.BASE_URL||'./')+'enemies/hell-enforcer.webp';
  return typeof document==='undefined'?relative:new URL(relative,document.baseURI).href;
}
export function EnemyPortrait({level,className='',alt}){
  const enemy=opponentForLevel(level);
  const [x,y,rightX,rightY,motion]=enemy.lights;
  return <div className={'oe-portrait '+className} data-motion={motion}
    role={alt===''?'presentation':'img'}
    aria-label={alt===''?undefined:alt??enemy.name+' — infernal opponent'}>
    <PortraitImage key={enemy.level} enemy={enemy} style={{
      '--eye-x':x+'%', '--eye-y':y+'%', '--right-x':rightX+'%', '--right-y':rightY+'%'
    }}/>
  </div>;
}

function PortraitImage({enemy,style}){
  const [failedLoads,setFailedLoads]=React.useState(0);
  const [loaded,setLoaded]=React.useState(false);
  const src=failedLoads?enemyFallbackUrl():enemyArtUrl(enemy.level);
  if(failedLoads>=2)return <span className="oe-portrait-missing">{enemy.name}</span>;
  return <div className={'oe-sprite'+(loaded?' lit':'')+(failedLoads?' fallback':'')} style={style}>
    <img key={src} className="oe-paint" src={src} alt="" draggable="false" decoding="async"
      onLoad={()=>setLoaded(true)} onError={()=>setFailedLoads(count=>count+1)}/>
  </div>;
}

export default function OverswingEnemyIntro({level,gate=1,mode,wave,onContinue,onBack,direct=null,prepared=false,children=null}){
  const enemy=opponentForLevel(level);
  const panel=React.useRef(null);
  const chapter=storyChapter(level);
  React.useEffect(()=>{
    if(prepared)panel.current?.querySelector('.draft-pick, .og-fight')?.focus({preventScroll:true});
  },[prepared]);
  return <div className={'oe-intro'+(prepared?' oe-intro-prepared':'')}
    role="dialog" aria-modal="true" aria-label={'Level '+level+' opponent: '+enemy.name}>
    <div className="oe-stage" data-act={chapter?.numeral}>
      {chapter&&<ChapterScene chapter={chapter} decorative/>}
      <div className="oe-intro-image-shell">
        <EnemyPortrait level={level} className="oe-intro-art" alt=""/>
      </div>
      <div className="oe-intro-embers" aria-hidden="true">
        {Array.from({length:23},(_,i)=><i key={i} style={{
          left:(3+(i*43)%94)+'%',animationDelay:-i*.73+'s',animationDuration:(2+i%4)+'s'
        }}/>)}
      </div>
      <header>
        {onBack&&<button type="button" className="oe-intro-back" onClick={onBack}>‹ MAP</button>}
        <span>{mode==='daily'?'DAILY TRIAL':mode==='endless'?'ENDLESS · WAVE '+wave:'LEVEL '+level}</span>
      </header>
      <div className="oe-intro-words">
        <div className="oe-rival-gate">
          <h2>{enemy.name}</h2>
          <span>GATE {gate} / 3</span>
        </div>
        <p aria-hidden={prepared}>{direct||enemy.line}</p>
      </div>
      {children&&<div className="oe-intro-preparation" ref={panel} aria-hidden={!prepared} inert={!prepared}>
        {children}
      </div>}
      <button type="button" className="oe-intro-continue"
        onClick={onContinue} disabled={prepared} autoFocus={!prepared}>
        {direct?'ENTER':'PREPARE FOR'} GATE {gate} <span aria-hidden="true">›</span>
      </button>
    </div>
  </div>;
}
