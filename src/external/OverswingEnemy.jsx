import Atmosphere from '../premium/Atmosphere.jsx';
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
  React.useLayoutEffect(()=>{
    const viewport=panel.current;
    const content=viewport?.querySelector('.forge-draft');
    if(!prepared||!content)return;
    // Keep the native swipe and keyboard scrolling. Only the indicator is custom.
    const sync=()=>{
      const height=viewport.clientHeight;
      const overflow=viewport.scrollHeight-height;
      viewport.toggleAttribute('data-rail',overflow>0);
      if(overflow<=0)return;
      const size=Math.max(24,height*height/viewport.scrollHeight);
      const fraction=Math.max(0,Math.min(1,viewport.scrollTop/overflow));
      viewport.style.setProperty('--rail-size',size+'px');
      viewport.style.setProperty('--rail-top',(height-size)*fraction+'px');
    };
    const observer=new ResizeObserver(sync);
    observer.observe(viewport);
    observer.observe(content);
    viewport.addEventListener('scroll',sync,{passive:true});
    sync();
    return ()=>{
      observer.disconnect();
      viewport.removeEventListener('scroll',sync);
      viewport.removeAttribute('data-rail');
    };
  },[prepared,gate,level]);
  React.useEffect(()=>{
    if(prepared)panel.current?.focus({preventScroll:true});
  },[prepared]);
  return <div className={'oe-intro'+(prepared?' oe-intro-prepared':'')}
    role="dialog" aria-modal="true" aria-label={'Level '+level+' opponent: '+enemy.name}>
    <div className="oe-stage" data-act={chapter?.numeral} data-level={level} data-long-name={enemy.name.length>16||undefined}>
      {chapter&&<ChapterScene chapter={chapter} decorative/>}
      <div className="oe-intro-image-shell">
        <EnemyPortrait level={level} className="oe-intro-art" alt=""/>
      </div>
      <Atmosphere chapter={chapter?.index??0} className="oe-intro-embers"/>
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
      {children&&<div className="oe-intro-preparation" ref={panel} tabIndex={-1} aria-hidden={!prepared} inert={!prepared}>
        {children}
      </div>}
      <button type="button" className="oe-intro-continue"
        onClick={onContinue} disabled={prepared} autoFocus={!prepared}>
        {direct?'ENTER':'PREPARE FOR'} GATE {gate} <span aria-hidden="true">›</span>
      </button>
    </div>
  </div>;
}
