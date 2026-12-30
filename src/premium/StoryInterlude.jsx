import StoryStage from './StoryStage.jsx';
import React, {useEffect,useState} from 'react';
import {CHAPTERS, DAWN, PROLOGUE, storyChapter} from './story.js';
import './story.css';

export function ChapterScene({chapter, decorative=false, children}) {
  return <div className="chapterScene" role={decorative?'presentation':'img'}
    aria-label={decorative ? undefined : chapter.scene} aria-hidden={decorative || undefined}>
    <div style={{'--scene-x':(chapter.index%3)*50+'%', '--scene-y':chapter.index<3?'0%':'100%'}}>{children}</div>
  </div>;
}

function ChapterJournal({chapter, onContinue, onPrologue}) {
  return <section className="forge storyInterlude chapterJournal" aria-label={chapter.title}>
    <ChapterScene chapter={chapter} decorative/>
    <h1>{chapter.numeral} · {chapter.title.toUpperCase()}</h1>
    <ol start={chapter.first} aria-label="Victories">
      {chapter.beats.map((line,i)=><li key={i}><b>{chapter.first+i}</b>{line}</li>)}
    </ol>
    <div className="journalActions">
      {chapter.index===0&&<button type="button" className="storyPrologue" onClick={onPrologue}>PROLOGUE</button>}
      <button type="button" className="storyNext" onClick={onContinue} autoFocus>TURN THE PAGE</button>
    </div>
  </section>;
}

// Between chapters the score follows the painting, even if the player
// is replaying a memory from a different part of the campaign.
function StoryPage({id,chapter,sound,page,label,onNext,onSkip,onMap,preview,restart}) {
  const dawn=id==='dawn';
  const ribbon=dawn?'THE LAST FLAME':id===1?'PROLOGUE':'CHAPTER '+chapter.numeral+' · '+chapter.title.toUpperCase();
  useEffect(()=>{
    sound.setAtmosphere('story:'+id,dawn?0:chapter.index);
    return ()=>sound.setAtmosphere('menu',chapter.index);
  },[id,chapter.index]);
  return <section className={'forge storyInterlude storyFilm'+(dawn?' daybreak':'')}
    data-story={id} aria-label={ribbon} onKeyDown={e=>{
      if(e.key==='Escape'&&onSkip){e.preventDefault();onSkip();}
    }}>
    <StoryStage id={id} chapter={chapter}/>
    <span className="storyDescription">{page.scene}</span>
    <div className="storyBar">
      {preview&&<button type="button" className="storySound" aria-label="Replay scene with saved sound settings"
        onClick={()=>{sound.unlock();restart();}}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/>
          <path d="M15 8q4 4 0 8M18 5q7 7 0 14"/>
        </svg> REPLAY
      </button>}
      {onMap&&<button type="button" className="storyMap" onClick={onMap}>LEVEL MAP</button>}
      {onSkip&&!dawn&&<button type="button" className="storySkip" onClick={onSkip}>SKIP <span aria-hidden="true">»</span></button>}
    </div>
    <div className="storyCaption">
      <div className="storyLines" aria-live="polite">
        <div className="storyRibbon">{ribbon}</div>
        <h1>{page.heading}</h1>
        {page.paragraphs.map(line=><p key={line}>{line}</p>)}
        {dawn&&<div className="storyEnd">THE END</div>}
      </div>
      <button type="button" className="storyNext" onClick={onNext}>{label} <span aria-hidden="true">›</span></button>
    </div>
  </section>;
}

export function StoryInterlude({level,onContinue,sound,replay=false,preview=false,toMap=false,onSkip,onMap,onHomecoming,fee=0}){
  const [id,setId]=useState(replay?'journal':level);
  const [take,setTake]=useState(0);
  const chapter=storyChapter(level);
  if(id==='journal')return <ChapterJournal chapter={chapter}
    onPrologue={()=>setId(1)} onContinue={()=>setId(level)}/>;
  const ending=id===CHAPTERS.at(-1).last;
  const page=id==='dawn'?DAWN:id===1?PROLOGUE:chapter;
  const journal=replay&&id===1;
  const exit=journal?()=>setId('journal'):onContinue;
  const destination=journal?'JOURNAL':replay?'CHAPTERS':preview?'BACK TO GAME':
    id==='dawn'?'RETURN HOME':toMap?'LEVEL MAP':page.action+(fee?' · '+fee+'G':'');
  return <StoryPage key={id+'-'+take} id={id} chapter={chapter} sound={sound} page={page}
    label={ending?page.action:destination} onMap={onMap} preview={preview} restart={()=>setTake(t=>t+1)}
    onSkip={onSkip||exit} onNext={()=>{
      if(ending){sound.unlock();setId('dawn');}
      else if(onHomecoming&&(id===1||id==='dawn'))onHomecoming();
      else exit();
    }}/>;
}
