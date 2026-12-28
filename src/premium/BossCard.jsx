import React, {useLayoutEffect, useRef} from 'react';
import {EnemyPortrait} from '../external/OverswingEnemy.jsx';
import {opponentForLevel} from '../external/overswingEnemies.js';
import Atmosphere from './Atmosphere.jsx';
import {ChapterScene} from './StoryInterlude.jsx';
import {storyChapter} from './story.js';
import {bossStory} from './bossStories.js';
import './bossCard.css';

function Corner(){
  return <svg className="bossCorner" viewBox="0 0 56 56" fill="none" aria-hidden="true">
    <path d="M0 56V0H56L32 4H19L4 19V32Z" fill="#916037"/>
    <path d="M1 48V1H48M1 30L6 18 18 6 30 1" stroke="#ffd789"/>
    <path d="M6 6L14 9 9 14Z" fill="#ffe2a6"/>
    <path d="M6 35Q16 16 35 6Q11 11 6 35" fill="#ecad5c"/>
  </svg>;
}

export default function BossCard({level,label,onClose,onPlay}){
  const dialog=useRef(null);
  const chapter=storyChapter(level);
  const enemy=opponentForLevel(level);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="bossCard" data-level={level} data-chapter={chapter.numeral}
    aria-labelledby="boss-title" aria-describedby="boss-lore"
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="bossSheet">
      <div className="bossArt" aria-hidden="true">
        <ChapterScene chapter={chapter} decorative/>
        <EnemyPortrait level={level} className="bossPortrait" alt=""/>
        <Atmosphere chapter={chapter.index} className="bossAir"/>
      </div>
      <div className="bossPennant"><small>LEVEL</small>{level}</div>
      <button type="button" className="bossClose" aria-label="Close boss story" onClick={onClose} autoFocus>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="#12090be6" stroke="#e1ae6d"/>
          <path d="M10.5 10.5l11 11m0-11l-11 11" fill="none" stroke="#ffe3a6" strokeWidth="1.8" strokeLinecap="round"/>
        </svg>
      </button>
      <div className="bossWords">
        <div className="bossChapter">CHAPTER {chapter.numeral} · {chapter.title.toUpperCase()}</div>
        <h2 className="bossName" id="boss-title" data-long={enemy.name.length>15||undefined}>{enemy.name}</h2>
        <div className="bossRule" aria-hidden="true"><i/></div>
        <p className="bossLore" id="boss-lore">{bossStory(level)}</p>
        <button className="bossPlay" type="button" data-priced={label.includes(' · ')||undefined} onClick={onPlay}>
          {label} <span aria-hidden="true">›</span>
        </button>
      </div>
      <div className="bossTrim"><Corner/><Corner/><Corner/><Corner/></div>
    </div>
  </dialog>;
}
