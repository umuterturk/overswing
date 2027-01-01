import Insignia from '../forge/Insignia.jsx';
import React,{useLayoutEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './overswingSoundControls.css';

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
// One compact settings button instead of separate Music and SFX toggles.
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
      if(event.key==='Escape'){event.preventDefault();setOpen(false);return;}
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
        aria-controls={dialogId} aria-label="Music and sound settings"
        title="Music & sound settings"
        onClick={()=>{
          sound.unlock(); // direct gesture: resume saved music if enabled
          setOpen(true);
        }}>
        <MusicNoteIcon/>
        <span>AUDIO</span>
      </button>
    </div>
    {open&&typeof document!=='undefined'&&createPortal(
      <div className="os-audio-modal-backdrop" role="presentation"
        onMouseDown={event=>{if(event.target===event.currentTarget)close();}}>
        <section className="os-audio-modal" id={dialogId} ref={panel}
          role="dialog" aria-modal="true" aria-labelledby={dialogId+'-title'}>
          <div className="os-audio-modal-title">
            <div>
              <span className="os-audio-kicker">OVERSWING · SOUND SYSTEM</span>
              <h2 id={dialogId+'-title'}>MUSIC &amp; SOUND</h2>
            </div>
            <button type="button" ref={closeButton} className="os-audio-close"
              onClick={close} aria-label="Close audio settings">×</button>
          </div>
          <div className="os-audio-select-section">
            <p className="os-audio-current-track">SCORE · <strong>{sound.title}</strong></p>
            <p className="os-audio-hint">The music follows each gate and the risk of your next flip.</p>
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
          <button className="os-audio-done" type="button" onClick={close}>
            BACK TO GAME
          </button>
        </section>
      </div>,document.body)
    }
  </>;
}
