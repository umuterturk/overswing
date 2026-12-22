import React, {useState} from 'react';
import {CHAPTERS, DAWN, storyChapter} from './story.js';
import './story.css';

export function ChapterScene({chapter, decorative=false, children}) {
  return <div className="chapterScene" role={decorative?'presentation':'img'}
    aria-label={decorative ? undefined : chapter.scene} aria-hidden={decorative || undefined}>
    <div style={{'--scene-x':(chapter.index%3)*50+'%', '--scene-y':chapter.index<3?'0%':'100%'}}>{children}</div>
  </div>;
}

// A small kinetic version of the same weight the player has spent thirty
// levels steering. The finale releases the weight from the throne.
function Pendant() {
  return <svg className="storyWeight" viewBox="0 0 100 118" aria-hidden="true">
    <g fill="none" stroke="#ffcc77" strokeWidth=".45" strokeLinecap="round">
      <path d="M10 80 Q50 110 90 80" opacity=".6"/>
      {Array.from({length:21}, (_,i) =>
        <path key={i} transform={'rotate('+((i-10)*3.4)+' 50 10)'}
          d={i%5===0?'M50 91v6':'M50 93v3'} />)}
      <g className="storySwing">
        <path d="M50 10v68" strokeWidth="1.5" stroke="#41150b"/>
        <path d="M50 10v68" strokeDasharray="2 .6" strokeWidth=".8"/>
        <path d="M50 74l6 9-6 8-6-8z" fill="#9a3207"/>
        <path d="M50 77l3.6 6-3.6 5-3.6-5z" fill="#fff9ca"/>
      </g>
    </g>
  </svg>;
}

// Window coordinates belong to the painting, so they follow it on every aspect ratio.
function HearthLights() {
  const windows=[[25,59],[32,55],[39,49],[45,65],[53,66],[61,54],[69,57],[74,57],[80,41],[86,40]];
  return windows.map(([x,y],index)=>
    <i key={index} className="hearthLight" style={{left:x+'%',top:y+'%',animationDelay:(.8+.135*index)+'s'}}/>
  );
}

function ChapterJournal({chapter, onContinue}) {
  return <section className="forge storyInterlude chapterJournal" aria-label={chapter.title}>
    <ChapterScene chapter={chapter} decorative/>
    <h1>{chapter.numeral} · {chapter.title.toUpperCase()}</h1>
    <ol start={chapter.first} aria-label="Victories">
      {chapter.beats.map((line,i)=><li key={i}><b>{chapter.first+i}</b>{line}</li>)}
    </ol>
    <button type="button" className="storyNext" onClick={onContinue} autoFocus>TURN THE PAGE</button>
  </section>;
}

export function StoryInterlude({level, onContinue, sound, replay=false, preview=false}) {
  const [journal,setJournal] = useState(replay);
  const [daybreak, setDaybreak] = useState(false);
  const chapter = storyChapter(level);
  const final = chapter.index === CHAPTERS.length - 1;
  if (journal) return <ChapterJournal chapter={chapter} onContinue={()=>setJournal(false)}/>;
  const page = daybreak ? DAWN : chapter;
  const leaving = daybreak || ((replay || preview) && !final);
  const destination = preview ? 'BACK TO GAME' : replay ? 'CHAPTERS' : 'LEVEL MAP';
  function advance() {
    if (!final || daybreak) return onContinue();
    sound?.unlock?.();
    sound?.play({type:'homecoming'});
    setDaybreak(true);
  }
  return <section className={'forge storyInterlude'+(daybreak?' daybreak':'')} aria-label="The Last Flame">
    <div className="storyWindow">
      <ChapterScene chapter={chapter} decorative={daybreak}/>
      {final && !daybreak && <Pendant/>}
      {daybreak && <ChapterScene chapter={DAWN}><HearthLights/></ChapterScene>}
      <div className="storyDust" aria-hidden="true">
        {Array.from({length:20},(_,i)=><i key={i} style={{
          left:(4+i*29%94)+'%', animationDelay:(-i*.81)+'s', animationDuration:(4+i%4)+'s'
        }}/>)}
      </div>
      <div className="storyRibbon">{daybreak?'THE LAST FLAME':'CHAPTER '+chapter.numeral+'   ·   '+chapter.title.toUpperCase()}</div>
    </div>
    <div key={page.index} className="storyLines" aria-live="polite">
      <h1>{page.heading.toUpperCase()}</h1>
      {page.paragraphs.map(line=><p key={line}>{line}</p>)}
      {daybreak && <div className="storyEnd">THE END</div>}
    </div>
    <button type="button" className="storyNext" onClick={advance} autoFocus>
      {leaving ? destination : chapter.action}
    </button>
  </section>;
}
