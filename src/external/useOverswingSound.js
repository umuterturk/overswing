import {useEffect,useRef,useState} from 'react';
import {createOverswingAudio,clampAudioVolume} from './overswingAudio.js';
import {scores,scoreId} from './forgeScore.js';
import {readSoundPreferences,persistSoundPreferences} from './overswingSoundPreferences.js';

// Both the document listeners and the map/story pointer handlers must wait
// for touch activation. A press can precede permission to start Web Audio.
function isAudioGesture(event){
  if(!event.isTrusted||document.hidden)return false;
  if(event.type==='touchstart'||event.type==='pointerdown')
    return navigator.userActivation?.isActive!==false;
  return true;
}

// One audio engine shared by the main page, preparation, quick game and journey.
// A saved volume never autoplays: music begins only after a user gesture.
export default function useOverswingSound(temporary=false){
  const [initial]=useState(()=>typeof window==='undefined'?
    readSoundPreferences(null):readSoundPreferences(window.localStorage));
  const [scene,setScene]=useState('menu');
  const [musicVolume,setMusicVolumeState]=useState(initial.musicVolume);
  const [sfxVolume,setSfxVolumeState]=useState(initial.sfxVolume);
  const [musicOn,setMusicOn]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const audioRef=useRef(null),tensionRef=useRef(.06);
  const musicRef=useRef(initial.musicVolume),sfxRef=useRef(initial.sfxVolume);
  const sceneRef=useRef('menu'),chapterRef=useRef(0),sceneStart=useRef(0);
  const setAtmosphere=(next,chapter=chapterRef.current)=>{
    if(sceneRef.current!==next)sceneStart.current=performance.now();
    chapterRef.current=chapter;
    sceneRef.current=next;
    setScene(next);
    audioRef.current?.setScene(next,chapter,sceneStart.current);
  };
  const persist=()=>{
    if(temporary)return;
    const storage=typeof window==='undefined'?null:window.localStorage;
    persistSoundPreferences(storage,{
      musicVolume:musicRef.current,sfxVolume:sfxRef.current,
      trackChoice:null
    });
  };
  const ensure=()=>{
    if(!audioRef.current){
      audioRef.current=createOverswingAudio(window,{adaptive:true});
      audioRef.current.setScene(sceneRef.current,chapterRef.current,sceneStart.current);
      audioRef.current.setSfxVolume(sfxRef.current);
      audioRef.current.setTension(tensionRef.current);
    }
    return audioRef.current;
  };
  const needsMusic=audio=>musicRef.current>0&&
    (!audio.musicOn||audio.musicVolume!==musicRef.current);
  const unlock=event=>{
    if(event&&!isAudioGesture(event))return false;
    // Gameplay taps must not create a Web Audio session when fully muted.
    if(musicRef.current===0&&sfxRef.current===0)return false;
    const audio=ensure();
    if(needsMusic(audio)){
      // The engine is silent until the saved music level is applied.
      // Set it first so an SFX=0 session can still start on this gesture.
      if(audio.setMusicVolume(musicRef.current)===0)return false;
    }else if(!audio.unlock())return false;
    setMusicOn(audio.musicOn);
    return true;
  };
  const restartAudio=()=>{
    if(musicRef.current===0&&sfxRef.current===0)return false;
    const audio=ensure();
    audio.restart();
    // The reset preserves the selected track, but the engine might not have
    // been started yet if the user has only opened the settings panel.
    if(needsMusic(audio))audio.setMusicVolume(musicRef.current);
    setMusicOn(audio.musicOn);
  };
  const setMusicVolume=value=>{
    const normalized=clampAudioVolume(Number(value));
    musicRef.current=normalized;
    setMusicVolumeState(normalized);
    if(normalized===0){
      audioRef.current?.setMusicVolume(0);
      setMusicOn(false);
    }else{
      // Slider interaction is itself a user gesture; begin or adjust playback.
      const audio=ensure();
      setMusicOn(audio.setMusicVolume(normalized)>0);
    }
    persist();
  };
  const setSfxVolume=value=>{
    const normalized=clampAudioVolume(Number(value));
    sfxRef.current=normalized;
    setSfxVolumeState(normalized);
    if(normalized>0&&!audioRef.current)unlock();
    else audioRef.current?.setSfxVolume(normalized);
    persist();
  };
  const play=action=>audioRef.current?.play(action);
  // Keep the existing Ritual transport if the gesture already unlocked it.
  // Stale title events must never change the gate's score or play the sweep.
  const titleSwing=direction=>{
    if(!['menu','title'].includes(sceneRef.current)||Math.abs(direction)!==1)return;
    if(sceneRef.current!=='title')setAtmosphere('title');
    if(unlock())play({type:'titleSwing',direction});
  };
  const setTension=(value,options={})=>{
    const normalized=Number.isFinite(value)?
      Math.max(0,Math.min(1,value)):.06;
    tensionRef.current=options.goalMet?.06:normalized;
    audioRef.current?.setTension(tensionRef.current,options);
  };
  useEffect(()=>{
    const pause=()=>audioRef.current?.suspend();
    const recover=()=>{
      if(!document.hidden)audioRef.current?.resume();
    };
    const visibility=()=>document.hidden?pause():recover();
    // iOS may restore a page through pageshow/focus without a reliable
    // visibilitychange, and may require a fresh gesture after interruption.
    const recoverOnGesture=event=>{
      if(!isAudioGesture(event)||!(musicRef.current>0||sfxRef.current>0))return;
      // A previous gesture may have allocated the engine but failed to
      // start music. In that case reapply the saved mix, even on touchend.
      if(audioRef.current&&!needsMusic(audioRef.current))audioRef.current?.unlock();
      else unlock();
    };
    // A visible page can lose focus to browser controls or a child frame.
    // Only a real page exit or background transition should tear down audio.
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',pause);
    window.addEventListener('pageshow',recover);
    window.addEventListener('focus',recover);
    document.addEventListener('pointerdown',recoverOnGesture,true);
    document.addEventListener('pointerup',recoverOnGesture,true);
    document.addEventListener('touchstart',recoverOnGesture,{capture:true,passive:true});
    document.addEventListener('touchend',recoverOnGesture,{capture:true,passive:true});
    document.addEventListener('click',recoverOnGesture,true);
    document.addEventListener('keydown',recoverOnGesture,true);
    return ()=>{
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('pagehide',pause);
      window.removeEventListener('pageshow',recover);
      window.removeEventListener('focus',recover);
      document.removeEventListener('pointerdown',recoverOnGesture,true);
      document.removeEventListener('pointerup',recoverOnGesture,true);
      document.removeEventListener('touchstart',recoverOnGesture,true);
      document.removeEventListener('touchend',recoverOnGesture,true);
      document.removeEventListener('click',recoverOnGesture,true);
      document.removeEventListener('keydown',recoverOnGesture,true);
      audioRef.current?.dispose();
      audioRef.current=null;
    };
  },[]);
  return {title:scores[scoreId(scene)].title,musicVolume,sfxVolume,musicOn,sfxOn:sfxVolume>0,
    settingsOpen,setSettingsOpen,setMusicVolume,setSfxVolume,setAtmosphere,unlock,restartAudio,play,titleSwing,setTension};
}
