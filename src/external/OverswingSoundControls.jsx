import {useLightEffects,setLightEffects} from '../forge/visualEffects.js';
import Insignia from '../forge/Insignia.jsx';
import React,{useLayoutEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './overswingSoundControls.css';

function SettingsIcon(){
  const metal=useId();
  return <svg className="settingsCog" viewBox="0 0 32 32" aria-hidden="true">
    <defs>
      <linearGradient id={metal} x2="0.25" y2="1">
        <stop stopColor="#ffefb3"/><stop offset=".44" stopColor="#ffbf54"/>
        <stop offset=".7" stopColor="#ac541b"/><stop offset="1" stopColor="#ffe6a0"/>
      </linearGradient>
    </defs>
    <path fill={'url(#'+metal+')'} stroke="#ffe1a3" strokeWidth=".65" fillRule="evenodd"
      d="M13.6 2h4.8l.9 3.7 1.8.7 3.3-2 3.2 3.2-2 3.3.7 1.8 3.7.9v4.8l-3.7.9-.7 1.8 2 3.3-3.2 3.2-3.3-2-1.8.7-.9 3.7h-4.8l-.9-3.7-1.8-.7-3.3 2-3.2-3.2 2-3.3-.7-1.8L2 18.4v-4.8l3.7-.9.7-1.8-2-3.3 3.2-3.2 3.3 2 1.8-.7ZM16 10a6 6 0 1 0 0 12 6 6 0 1 0 0-12"/>
    <circle cx="16" cy="16" r="8" fill="none" stroke="#753417" strokeWidth="1"/>
  </svg>;
}
function MusicNoteIcon(){
  return <Insignia kind="music"/>;
}
function usesIOSAudio(){
  return /iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}
function VolumeRow({id,title,value,onChange}){
  return <div className="os-audio-volume">
    <div className="os-audio-volume-head">
      <label htmlFor={id}>{title}</label>
      <output htmlFor={id}>{value===0?'OFF':value+'%'}</output>
    </div>
    <input id={id} type="range" min="0" max="100" step="1"
      value={value} onChange={e=>onChange(Number(e.target.value))}
      style={{'--audio-progress':value+'%'}}
      aria-valuetext={value===0?'Off':value+' percent'}/>
    <div className="os-audio-range-labels"><span>0 · OFF</span><span>100 · FULL</span></div>
  </div>;
}
function AnimationSetting(){
  const light=useLightEffects();
  const id=useId();
  return <button className="os-animation-setting" type="button" role="switch"
    aria-checked={light} aria-labelledby={id} aria-describedby={id+'-hint'}
    onClick={()=>setLightEffects(!light)}>
    <span>
      <strong id={id}>REDUCE ANIMATIONS</strong>
      <small id={id+'-hint'}>Fewer effects for smoother play on older phones.</small>
    </span>
    <span aria-hidden="true">{light?'ON':'OFF'}</span>
  </button>;
}

// Portal keeps the modal above cards, coin flights, and all feedback layers.
export default function OverswingSoundControls({sound,className=''}){
  const [open,setOpen]=useState(false);
  const trigger=useRef(null),panel=useRef(null),closeButton=useRef(null);
  const dialogId=useId(),musicId=useId(),sfxId=useId();
  const setSettingsOpen=sound?.setSettingsOpen;
  useLayoutEffect(()=>{
    if(!open)return;
    // A delayed native lesson dialog would make this entire portal inert.
    setSettingsOpen?.(true);
    closeButton.current?.focus();
    const keydown=event=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key!=='Tab'||!panel.current)return;
      const focusables=[...panel.current.querySelectorAll(
        'button:not(:disabled),select:not(:disabled),input:not(:disabled)')];
      if(!focusables.length)return;
      const first=focusables[0],last=focusables[focusables.length-1];
      if(event.shiftKey&&document.activeElement===first){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&document.activeElement===last){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',keydown);
    return ()=>{
      document.removeEventListener('keydown',keydown);
      setSettingsOpen?.(false);
    };
  },[open,setSettingsOpen]);
  const close=()=>{setOpen(false);trigger.current?.focus();};
  if(!sound)return null;
  return <>
    <div className={'os-sound-controls '+className}>
      <button type="button" ref={trigger} className="os-audio-settings-trigger"
        aria-haspopup="dialog" aria-expanded={open}
        aria-controls={dialogId} aria-label="Music, sound and animation settings"
        title="Game settings"
        onClick={()=>{
          sound.unlock(); // direct gesture: resume saved music if enabled
          setOpen(true);
        }}>
        <SettingsIcon/>
      </button>
    </div>
    {open&&typeof document!=='undefined'&&createPortal(
      <div className="os-audio-modal-backdrop" role="presentation"
        onMouseDown={event=>{if(event.target===event.currentTarget)close();}}>
        <section className="os-audio-modal" id={dialogId} ref={panel}
          role="dialog" aria-modal="true" aria-labelledby={dialogId+'-title'}>
          <div className="os-audio-modal-title">
            <div>
              <span className="os-audio-kicker">OVERSWING</span>
              <h2 id={dialogId+'-title'}>SETTINGS</h2>
            </div>
            <button type="button" ref={closeButton} className="os-audio-close"
              onClick={close} aria-label="Close settings">×</button>
          </div>
          <div className="os-audio-select-section">
            <p className="os-audio-current-track">SCORE · <strong>{sound.title}</strong></p>
          </div>
          <VolumeRow id={musicId} title="MUSIC VOLUME"
            value={sound.musicVolume} onChange={sound.setMusicVolume}/>
          <VolumeRow id={sfxId} title="SOUND EFFECTS"
            value={sound.sfxVolume} onChange={sound.setSfxVolume}/>
          <p className="os-audio-note">
            {usesIOSAudio()?'Turn off Silent Mode to hear the game.':
              'Each volume saves automatically. Set it to 0 to mute.'}
          </p>
          <button className="os-audio-restart" type="button"
            onClick={sound.restartAudio} aria-label="Restart music and sound">
            <MusicNoteIcon/> RESTART AUDIO
          </button>
          <AnimationSetting/>
          <button className="os-audio-done" type="button" onClick={close}>
            BACK TO GAME
          </button>
        </section>
      </div>,document.body)
    }
  </>;
}
