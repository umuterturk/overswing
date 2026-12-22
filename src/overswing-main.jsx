import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import ExternalPlay from './external/ExternalPlay.jsx';
import FullscreenFit from './external/FullscreenFit.jsx';
import {StoryInterlude} from './premium/StoryInterlude.jsx';
import {storyPreview} from './premium/story.js';
import {createOverswingAudio} from './external/overswingAudio.js';
import {readSoundPreferences} from './external/overswingSoundPreferences.js';
import './fonts.js';
import './styles.css';
import './release/standalone.css';
import './forge/machine.css';
import './forge/motion.css';
import './forge/outcomes.css';
import './forge/interface.css';
import {registerOverswingOffline} from './release/registerOffline.js';

// Dedicated portal/PWA entry. It intentionally does not load the Game Lab catalog.
const GAME={slug:'overswing'};
function StoryPreview({level,onContinue}){
  const [audio]=useState(()=>createOverswingAudio());
  useEffect(()=>{
    audio.setSfxVolume(readSoundPreferences(window.localStorage).sfxVolume);
    return ()=>audio.dispose();
  },[audio]);
  return <FullscreenFit>
    <StoryInterlude level={level} preview sound={audio} onContinue={onContinue}/>
  </FullscreenFit>;
}
function OverswingStandalone(){
  const [preview,setPreview]=useState(()=>storyPreview(window.location.search));
  function closePreview(){
    // Do not pass debug state resets through from a shared story link.
    const url=new URL(window.location.href);
    for(const key of ['story','level','opening','market','gold','royals'])url.searchParams.delete(key);
    window.history.replaceState(window.history.state,'',url.href);
    setPreview(null);
  }
  useEffect(()=>{
    document.documentElement.classList.add('overswing-full-active');
    document.body.classList.add('overswing-full-active');
    return ()=>{
      document.documentElement.classList.remove('overswing-full-active');
      document.body.classList.remove('overswing-full-active');
    };
  },[]);
  return <div className="overswing-fullscreen" lang="en">
    {preview?<StoryPreview level={preview} onContinue={closePreview}/>:<ExternalPlay game={GAME} fullView/>}
  </div>;
}
createRoot(document.getElementById('root')).render(
  <React.StrictMode><OverswingStandalone/></React.StrictMode>
);
registerOverswingOffline();
