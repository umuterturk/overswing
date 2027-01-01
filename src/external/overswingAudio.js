import {createFoley,relicThemes} from './forgeFoley.js';
import {createTitleSweep} from './titleSweep.js';
import {royalRank} from './overswingRoyals.js';
import {createForgeScore,createScoreCache,createScoreDecoder} from './forgeScore.js';
// Audio starts solely after a player's gesture and is cleaned up on unmount.
import {crossingCue,multiplierFeedbackForAction,potCrackForAction} from './overswingFeedback.js';
import {musicLayerMix} from './overswingTension.js';
import {grooveForTension,nextGroove,grooveEvents,MUSIC_GROOVES,
  tempoForGroove,approachTempo,synthwaveBassPitch} from './overswingGrooves.js';
import {MUSIC_RIFF,MUSIC_TRACKS,trackNoteAt} from './overswingTracks.js';
import {THRILLER_TRACKS,THRILLER_START,GAMEPLAY_TRACKS,
  thrillerNoteAt,thrillerTempoForGroove} from './overswingThriller.js';
export {MUSIC_RIFF,MUSIC_TRACKS} from './overswingTracks.js';

export const AUDIO_CUES=Object.freeze(['flip','steer','zero','snap','bank','summon']);
export const BONUS_AUDIO_CUES=Object.freeze(['jackpot','swing','flipTier','potCrack']);
export function bonusAudioCuesForAction(action){
  if(potCrackForAction(action))return ['potCrack'];
  const feedback=multiplierFeedbackForAction(action);
  if(!feedback)return [];
  return [feedback.kind==='flip'?'flipTier':feedback.kind];
}
// Ground impacts follow a real Pot loss, never an ordinary SNAP or shield save.
// Bigger lost payouts produce a slightly longer cascade, safely capped for mobile.
export function lostCoinClinkCount(action){
  if(!potCrackForAction(action))return 0;
  const amount=Math.max(0,Number(action.lostPayout)||0);
  return Math.min(12,4+Math.round(2*Math.log10(1+amount)));
}
export function audioCueForAction(action){
  if(!action)return null;
  if(action.type==='bank')return Number(action.points)>0?'bank':null;
  if(action.type==='summon')return 'summon';
  if(action.type!=='flip'&&action.type!=='steer')return null;
  if(action.snap)return 'snap';
  if(action.zeroBreak||action.resetFour)return 'zero';
  return action.type;
}
const effectIds=new Set(['foresight','harvest','shield','burn','discovery','forgeHit','dealCard','victory','gateRumble',
  'homecoming','clockTick','clockTock','clockCatch','throneImpact']);
export function effectForAction(action){
  if(action?.type==='wild'&&action.wildId==='shuffle')return 'shuffle';
  return effectIds.has(action?.type)?action.type:audioCueForAction(action);
}
const PITCH=Object.freeze({E:82.41,F:87.31,G:98,A:110,B:123.47,C:130.81,D:146.83});
// The maximum tension tempo; actual scheduling uses the selected groove BPM.
export const MUSIC_TEMPO=132;
// OFF / ON / LOUD. LOUD has 4x the music-bus gain of ON (+12 dB
// before the shared dynamics limiter). The limiter keeps peaks controlled,
// while leaving normal music and the independent SFX level unchanged.
export const MUSIC_VOLUMES=Object.freeze([0,.80,3.20]);
export function nextMusicLevel(level){
  if(!Number.isInteger(level)||level<0||level>2)throw new RangeError('Invalid music level');
  return (level+1)%3;
}
// User-facing 0–100 sliders. A quadratic music curve keeps quiet levels useful,
// while 100 retains the previous LOUD setting and dynamics protection.
export function clampAudioVolume(value){
  if(!Number.isFinite(value))throw new RangeError('Invalid audio volume');
  return Math.min(100,Math.max(0,Math.round(value)));
}
export function musicGainForVolume(value){
  return +(MUSIC_VOLUMES[2]*(clampAudioVolume(value)/100)**2).toFixed(6);
}
export function sfxGainForVolume(value){
  return +(.85*(clampAudioVolume(value)/100)**1.6).toFixed(6);
}
export function scoreNoteAt(step,trackId=0){
  const symbol=trackNoteAt(step,trackId);
  return symbol?PITCH[symbol]:null;
}

export function createOverswingAudio(host=typeof window!=='undefined'?window:null,{adaptive=false}={}){
  // The caches can outlive a playback context, but a stalled decoder must
  // not follow the player into a new session. Keep completed buffers only.
  let decoder;
  const decode=bytes=>{
    decoder??=createScoreDecoder(host,()=>context);
    return decoder(bytes);
  };
  const cache=adaptive?createScoreCache(host,decode):null;
  const effectsCache=adaptive&&host?.fetch?createScoreCache(host,decode):null;
  let score=null,scene='home',chapter=0,foley=null,sweep=null;
  // Scene age survives a deferred first gesture and iOS context replacement.
  let sceneStart=0;
  const now=()=>host?.performance?.now?.()??Date.now();
  const sceneAge=()=>Math.max(0,(now()-sceneStart)/1000);
  function releaseSweep(){
    sweep?.stop();
    sweep=null;
  }
  function syncEffects(){
    if(!effectsCache||!context||!sfxOn||backgrounded||context.state!=='running')return;
    if(!foley){
      foley=createFoley(context,sfxBus,effectsCache);
      foley.setRisk(targetTension);
    }
    foley.change(scene,chapter,sceneAge());
  }
  function setScene(next,index=0,startedAt=now()){
    if(scene!==next)sceneStart=startedAt;
    if(next!=='title')releaseSweep();
    scene=next;
    chapter=Number.isInteger(index)&&index>=0&&index<5?index:0;
    score?.change(scene,chapter,sceneAge());
    syncEffects();
  }
  let context=null,master=null,musicBus=null,sfxBus=null,timer=null,trackBuses=null,cinemaBus=null;
  let lastAudioTime=0,lastProgressAt=0;
  let nextStep=0,nextAt=0,musicOn=false,sfxOn=true,noise=null;
  let musicVolume=0,sfxVolume=100,backgrounded=false;
  let targetTension=.12,smoothedTension=.12,activeGroove=0;
  let currentTempo=60,musicLevel=0;
  let selectedTrack=0,requestedTrack=0,crossfade=null,goalResolved=false;
  let cinematic=false,menuMusic=false;
  const TRACK_FADE_SECONDS=1.8;
  const canPlay=()=>!!(host&&(host.AudioContext||host.webkitAudioContext));
  const ctx=()=>{
    // WebKit can leave resume() pending or report "running" with a frozen
    // clock. Check only on gestures, allowing a slow start and multiple
    // events from the same tap without continuously rebuilding the graph.
    if(context){
      if(context.state==='closed'||
         (context.currentTime===lastAudioTime&&now()-lastProgressAt>=1000))releaseContext();
      else if(context.currentTime!==lastAudioTime){
        lastAudioTime=context.currentTime;
        lastProgressAt=now();
      }
    }
    if(context||!canPlay())return context;
    const AudioContext=host.AudioContext||host.webkitAudioContext;
    // During an iOS route change the hardware can be unavailable for a tap.
    // Leave the engine uninitialized so the next activation can retry.
    try{context=new AudioContext();}catch{return null;}
    lastAudioTime=context.currentTime;
    lastProgressAt=now();
    master=context.createGain();master.gain.value=.32;
    musicBus=context.createGain();
    musicBus.gain.value=musicOn?musicGainForVolume(musicVolume):0;
    sfxBus=context.createGain();sfxBus.gain.value=sfxGainForVolume(sfxVolume);
    if(!adaptive){
      // Each track has its own channel under the music bus. The outgoing and
      // incoming themes are rendered simultaneously only during a crossfade.
      // The limiter continues protecting the combined music + SFX output.
      trackBuses=MUSIC_TRACKS.map((track,i)=>{
        const channel=context.createGain();
        channel.gain.value=i===selectedTrack?1:0;
        channel.connect(musicBus);
        return channel;
      });
      // Preserve the original bus positions, including the cinematic bus, for
      // interrupted iOS sessions and existing gameplay settings.
      cinemaBus=context.createGain();
      cinemaBus.gain.value=cinematic||menuMusic?1:0;
      cinemaBus.connect(musicBus);
      THRILLER_TRACKS.forEach((track,i)=>{
        const channel=context.createGain();
        channel.gain.value=selectedTrack===THRILLER_START+i?1:0;
        channel.connect(musicBus);
        trackBuses.push(channel);
      });
      if(cinematic||menuMusic)trackBuses[selectedTrack].gain.value=0;
    }
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-16;limiter.knee.value=12;limiter.ratio.value=4;
    limiter.attack.value=.004;limiter.release.value=.12;
    musicBus.connect(master);sfxBus.connect(master);master.connect(limiter);
    limiter.connect(context.destination);
    const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*.5),context.sampleRate);
    const data=buffer.getChannelData(0);
    // Deterministic white noise, shared by every snare/hi-hat/SNAP burst.
    let seed=0x18F1C4;
    for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=(seed/4294967296)*2-1;}
    noise=buffer;
    const active=context;
    // Safari can change to "interrupted" without a visibility event.
    // Re-arm the clock when the browser restores the context itself.
    active.onstatechange=()=>{
      if(context!==active)return;
      if(active.state==='running')startScheduler();
      else if(active.state==='interrupted'||active.state==='closed'){
        // iOS WebKit sometimes never resolves resume() or reports "running"
        // while the audio graph is silent. Retire the broken graph entirely.
        releaseContext();
      }else {clearScheduler();score?.dispose();score=null;foley?.dispose();foley=null;}
    };
    return context;
  };
  function clearScheduler(){
    if(timer!==null){host?.clearInterval(timer);timer=null;}
  }
  function releaseContext(){
    const old=context;
    sweep=null;
    foley?.dispose();foley=null;
    clearScheduler();
    score?.dispose();score=null;
    cache?.cancelPending();
    effectsCache?.cancelPending();
    decoder=null;
    context=null;master=null;musicBus=null;sfxBus=null;
    trackBuses=null;cinemaBus=null;noise=null;crossfade=null;
    selectedTrack=requestedTrack;
    if(!old)return;
    old.onstatechange=null;
    if(old.state!=='closed'){
      // Never await a close/resume promise while the phone is backgrounded.
      // Some iOS versions leave those promises pending indefinitely.
      try{Promise.resolve(old.close()).catch(()=>{});}catch{}
    }
  }
  function startScheduler(){
    if(!foley)syncEffects();
    if(!context||!musicOn||backgrounded||context.state!=='running'||
      timer!==null)return;
    if(adaptive){
      score=createForgeScore(context,musicBus,cache,tone);
      score.setRisk(targetTension);
      score.change(scene,chapter,sceneAge());
      timer=host.setInterval(()=>score?.tick(),65);
      return;
    }
    // Discard any old lookahead after sleep: never burst all missed notes.
    nextAt=context.currentTime+.05;
    schedule();
    timer=host.setInterval(schedule,80);
  }
  function wakeContext(){
    const audio=ctx();
    if(!audio)return false;
    score?.retry();
    foley?.retry();
    if(audio.state==='running')startScheduler();
    else if(audio.state==='suspended'||audio.state==='interrupted'){
      try{
        Promise.resolve(audio.resume()).then(()=>{
          // A pending resume may settle after unmount, suspension or recreation.
          if(context===audio&&audio.state==='running')startScheduler();
        }).catch(()=>{});
      }catch{/* Another gesture can retry an iOS-blocked resume. */}
    }
    return true;
  }
  // A game soundtrack is secondary to external media (YouTube, podcasts).
  // Unlike 'playback', 'ambient' is allowed to mix with other apps on iOS.
  // Do not touch the session at all while both volume sliders are zero.
  function configureMixableAudioSession(){
    try{
      const session=host?.navigator?.audioSession;
      if(!session||typeof session.type!=='string')return;
      if(session.type!=='ambient')session.type='ambient';
    }catch{/* Unsupported or restricted iOS/WebKit implementation. */}
  }
  function unlock(){
    if(musicVolume===0&&sfxVolume===0)return false;
    backgrounded=false;
    configureMixableAudioSession();
    return wakeContext();
  }
  function tone(frequency,time,duration,volume,type='square',bus=sfxBus,slide=null){
    if(!context||!bus)return;
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(Math.max(20,frequency),time);
    if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(20,slide),time+duration);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume),time+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    osc.connect(gain);gain.connect(bus);
    osc.start(time);osc.stop(time+duration+.014);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  // Original analog-style synthwave bass: a filtered saw with an octave
  // overtone and a short, rounded filter envelope. The bass follows a steady
  // arpeggiated pattern; no soundtrack samples or external audio assets.
  function synthBass(frequency,time,duration,volume,brightness=0,bus=musicBus){
    if(!context||!bus)return;
    const low=context.createOscillator();
    const overtone=context.createOscillator();
    const filter=context.createBiquadFilter();
    const gain=context.createGain();
    low.type='sawtooth';
    overtone.type='square';
    low.frequency.setValueAtTime(Math.max(35,frequency),time);
    overtone.frequency.setValueAtTime(Math.max(70,frequency*2.004),time);
    filter.type='lowpass';
    const cutoff=390+brightness*490;
    filter.frequency.setValueAtTime(cutoff,time);
    filter.frequency.exponentialRampToValueAtTime(195,time+Math.max(.06,duration*.85));
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(Math.max(.002,volume),time+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    low.connect(filter);overtone.connect(filter);filter.connect(gain);gain.connect(bus);
    low.start(time);overtone.start(time);
    low.stop(time+duration+.014);overtone.stop(time+duration+.014);
    low.onended=()=>{low.disconnect();overtone.disconnect();
      filter.disconnect();gain.disconnect();};
  }
  function blast(time,duration,volume,bus=sfxBus,cutoff=1500){
    if(!context||!noise||!bus)return;
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    source.buffer=noise;filter.type='lowpass';filter.frequency.value=cutoff;
    gain.gain.setValueAtTime(Math.max(.001,volume),time);
    gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
    source.connect(filter);filter.connect(gain);gain.connect(bus);
    source.start(time);source.stop(time+duration+.001);
    source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  }

  // One bronze strike. Split partials beat against each other as the high
  // modes die away. Keep the prime and tierce audible on small speakers.
  function crossingBell(at, power) {
    blast(at, .054, .11, sfxBus, 2700);
    tone(164, at, .14, .11, 'triangle', sfxBus, 72);
    const tail = 1 + .26 * power;
    for (const [hz, duration, level] of [
      [109.6, 2.03, .19], [219.8, 1.85, .14], [261.7, 1.55, .105],
      [330.2, 1.03, .064], [439.3, 1.24, .082], [442.1, 1.07, .046],
      [649, .83, .045], [892, .46, .037], [1227, .32, .029],
    ]) tone(hz, at, duration * tail, level, 'sine');
    // Two quiet, diffuse stone-wall reflections. Strength changes resonance,
    // not the volume of the initial transient.
    tone(218.4, at + .066, 1.85 * tail, .034 + power * .022, 'sine');
    tone(262.3, at + .109, 1.52 * tail, .021 + power * .018, 'sine');
  }

  // Fast but restrained horror percussion. Three arrangements have different
  // bass movement, accents and dissonance; tension changes tempo and density,
  // not loudness. This uses the existing Web Audio clock and fade buses.
  function renderThrillerStep(trackId,step,time,groove,layers,beat,sixteenth){
    const track=THRILLER_TRACKS[trackId-THRILLER_START];
    const bus=trackBuses[trackId],local=step%16,bar=Math.floor(step/16);
    const root=PITCH[track.roots[bar%4]];
    const note=thrillerNoteAt(step,trackId);
    if(local===0){
      // An ominous two-note drone lives below the moving percussion.
      synthBass(root*.5,time,beat*3.15,.059*layers.bass,.05,bus);
      tone(root*1.059,time+.045,beat*2.8,.012,'triangle',bus,root*1.024);
      if(track.style==='signal')
        tone(root*1.414,time+.1,beat*2.1,.012,'sine',bus,root*1.47);
    }
    if(note){
      const pitch=PITCH[note]*track.octave;
      const duration=track.style==='knock'?beat*.53:beat*.31;
      tone(pitch,time,duration,.040*track.leadGain,
        track.lead,bus,pitch*(track.style==='signal'?1.032:.988));
      if(track.style==='signal'&&local%4===3)
        tone(pitch*1.059,time+.045,sixteenth*.92,.014,'sine',bus,pitch*.992);
    }
    if(groove.bass){
      const bassNote=root*track.bass[Math.floor(local/4)];
      synthBass(bassNote,time,activeGroove>=2?beat*.27:beat*.43,
        .075*layers.bass,.12+activeGroove*.12,bus);
    }
    if(groove.chord&&(local===0||local===8)){
      tone(root*track.chord[0],time,beat*(activeGroove?1.3:2.3),
        .015*layers.menace,'sine',bus);
      tone(root*track.chord[1],time+.06,beat*1.5,
        .011,'triangle',bus,root*1.37);
    }
    if(groove.kick||(activeGroove>=1&&track.kicks.includes(local))){
      tone(102,time,.14,.122*layers.percussion,'sine',bus,40);
      blast(time,.026,.027*layers.percussion,bus,350);
    }
    if(groove.snare){
      blast(time,.10,groove.fill?.072:.059,bus,1120);
      tone(132,time,.075,.017,'triangle',bus,76);
    }
    if(groove.hat||(activeGroove>=1&&track.hats.includes(local)))
      blast(time,.03,.017*layers.percussion,bus,3600);
    if(groove.ghost)blast(time,.045,.020,bus,870);
    if(groove.openHat&&activeGroove>=2)blast(time,.085,.023,bus,3100);
    if(track.style==='knock'&&(local===3||local===11))
      tone(root*2.02,time,.09,.025,'triangle',bus,root*1.4);
    if(track.style==='chase'&&activeGroove>=2&&(local===7||local===15))
      tone(root*2.5,time,sixteenth*.78,.027,'sawtooth',bus,root*1.35);
    if(track.style==='signal'&&(local===6||local===14)){
      tone(root*3.03,time,.10,.020,'sine',bus,root*2.66);
      if(activeGroove>=2)blast(time,.06,.017,bus,1350);
    }
  }
  function renderTrackStep(trackId,step,time,groove,layers,beat,sixteenth){
    if(trackId>=THRILLER_START){
      renderThrillerStep(trackId,step,time,groove,layers,beat,sixteenth);
      return;
    }
    const track=MUSIC_TRACKS[trackId];
    const bus=trackBuses[trackId],local=step%16,bar=Math.floor(step/16);
    const note=scoreNoteAt(step,trackId);
    const root=PITCH[track.roots[bar%4]];
    // Six different melodic phrases, waveforms, chord voicings, and bass
    // patterns over the same synchronized score grid. No borrowed audio.
    if(note){
      tone(note*track.octave,time,(beat/2)*.86,
        .085*track.leadGain,track.lead,bus,
        note*track.octave*.995);
    }
    if(groove.bass){
      const duration=activeGroove<2?beat*.53:beat*.30;
      const bassNote=trackId===0?synthwaveBassPitch(root,local):
        root*track.bass[Math.floor(local/4)];
      synthBass(bassNote,time,duration,.083*layers.bass,
        activeGroove/3+(trackId%3)*.12,bus);
    }
    if(groove.chug)
      tone(root*2,time,sixteenth*.84,.039*layers.menace,
        'sawtooth',bus,root*1.91);
    if(groove.chord){
      const hold=activeGroove===0?beat*2.5:beat*1.5;
      tone(root*track.chord[0],time,hold,.020,'triangle',bus);
      tone(root*track.chord[1],time,hold,.014,'triangle',bus);
    }
    if(groove.echo&&note)
      tone(note*track.octave,time+sixteenth*.52,sixteenth*.43,
        .025*layers.menace,'square',bus);
    // Core synthwave drum machine; each new theme adds its own percussion
    // accents so switching tracks changes more than the lead melody.
    if(groove.kick||track.kicks.includes(local)&&activeGroove>=1){
      tone(120,time,.16,.14*layers.percussion,'sine',bus,44);
      blast(time,.028,.034*layers.percussion,bus,2300);
    }
    if(groove.snare){
      blast(time,.115,groove.fill?.105:.095,bus,1900);
      tone(178,time,.084,.026,'triangle',bus,91);
    }
    if(groove.ghost)blast(time,.062,.043,bus,1650);
    if(groove.hat||track.hats.includes(local)){
      blast(time,.035,.026*layers.percussion,bus,5800);
    }
    if(groove.openHat)blast(time,.11,.032,bus,7200);
    if(local===14&&bar%4===3)
      tone(root*4,time,sixteenth*.95,.031,'triangle',bus,root*3.56);
  }
  // A separate, original procedural horror score. Slow 44 BPM, subsonic-feeling
  // pulses, dissonant suspended drones and occasional distant metal creaks.
  // No samples and no extra timers: it uses the same iOS-safe audio scheduler.
  function renderCinematicStep(step,time,beat){
    const local=step%16;
    if(local===0){
      synthBass(41.2,time,beat*3.1,.12,.0,cinemaBus);
      tone(55,time,beat*3.1,.034,'sine',cinemaBus,54.6);
      tone(58.27,time+.11,beat*2.7,.016,'triangle',cinemaBus,55);
    }
    if(local===8){
      synthBass(36.7,time,beat*2.7,.092,.0,cinemaBus);
      tone(43.6,time,beat*2.5,.024,'triangle',cinemaBus,41.2);
    }
    if(local===12){
      tone(123.5,time,beat*1.5,.020,'sine',cinemaBus,104);
      blast(time,beat*.85,.008,cinemaBus,520);
    }
  }
  // Eight-bar, ~26-second original home theme at 74 BPM, compared with the
  // 44 BPM cinematic drone. Procedural dark ambience, not a short sample loop.
  function renderMenuStep(step,time,beat){
    const local=step%16,bar=Math.floor(step/16)%8;
    const roots=[41.2,36.71,43.65,38.89,49,41.2,36.71,55];
    const root=roots[bar];
    if(local===0){
      synthBass(root,time,beat*3.2,.092,.05,cinemaBus);
      tone(root*1.5,time,beat*3.25,.023,'triangle',cinemaBus,root*1.497);
      tone(root*2.12,time+.11,beat*2.7,.014,'sine',cinemaBus,root*2.08);
      tone(95,time,.16,.062,'sine',cinemaBus,44);
      blast(time,.18,.018,cinemaBus,240);
    }
    if(local===6){
      tone(root*.88,time,beat*1.7,.012,'triangle',cinemaBus,root*.86);
      blast(time,.085,.009,cinemaBus,550);
    }
    if(local===8){
      tone(91,time,.15,.046,'sine',cinemaBus,43);
      synthBass(root*.75,time,beat*1.4,.065,0,cinemaBus);
    }
    if(local===11&&bar%2===1)
      tone(root*3,time,beat*.8,.010,'sine',cinemaBus,root*2.83);
    if(local===14&&bar%4===3)
      blast(time,.25,.012,cinemaBus,900);
  }
  function rampBus(param,to,now,seconds=1.8){
    param.cancelScheduledValues(now);
    // Use setTargetAtTime to stay compatible with Safari/iOS and test shims.
    param.setTargetAtTime(to,now,seconds/4);
  }
  function setAtmosphere(mode){
    if(mode!==null&&mode!=='menu'&&mode!=='cinematic')
      throw new RangeError('Invalid atmosphere mode');
    const nextCinema=mode==='cinematic',nextMenu=mode==='menu';
    if(cinematic===nextCinema&&menuMusic===nextMenu)return mode;
    cinematic=nextCinema;menuMusic=nextMenu;
    if((cinematic||menuMusic)&&crossfade){
      crossfade=null;selectedTrack=requestedTrack;
    }
    if(!context||!trackBuses||!cinemaBus)return mode;
    const now=context.currentTime;
    rampBus(cinemaBus.gain,cinematic||menuMusic?1:0,now);
    // The existing selected track remains untouched. Its bus fades in when
    // starting combat and fades out on the home screen; same audio context.
    trackBuses.forEach((bus,i)=>rampBus(bus.gain,
      cinematic||menuMusic?0:(i===requestedTrack?1:0),now));
    if(!cinematic&&!menuMusic){
      selectedTrack=requestedTrack;
      crossfade=null;
      activeGroove=grooveForTension(targetTension);
      currentTempo=requestedTrack>=THRILLER_START?
        thrillerTempoForGroove(activeGroove):tempoForGroove(activeGroove);
    }
    return mode;
  }
  function setCinematic(enabled){
    return setAtmosphere(enabled?'cinematic':null)==='cinematic';
  }
  // The three-factor gate tension is already stable. Respond to it quickly
  // with a short note-level envelope and musical changes ON THE BEAT, never
  // the old two-bar delay. Keep gradual tempo ramps to avoid a speed jump.
  function scheduleStep(step,time){
    if(cinematic||menuMusic){
      currentTempo=cinematic?44:74;
      if(cinematic)renderCinematicStep(step,time,60/currentTempo);
      else renderMenuStep(step,time,60/currentTempo);
      return;
    }
    const local=step%16;
    const descending=targetTension<smoothedTension;
    const rate=goalResolved?.65:descending?.28:.19;
    smoothedTension+=rate*(targetTension-smoothedTension);
    if(local%4===0){
      activeGroove=nextGroove(activeGroove,smoothedTension);
      if(activeGroove===0)goalResolved=false;
    }
    const layers=musicLayerMix(smoothedTension);
    const tempoTrack=crossfade?crossfade.to:requestedTrack;
    currentTempo=approachTempo(currentTempo,
      tempoTrack>=THRILLER_START?thrillerTempoForGroove(activeGroove):
        tempoForGroove(activeGroove),goalResolved?5:3);
    const beat=60/currentTempo,sixteenth=beat/4;
    // Both themes share the same 16-step clock. No timeline restart on a gate
    // change; only these two buses overlap during the 1.8-second crossfade.
    const active=crossfade?[crossfade.from,crossfade.to]:[selectedTrack];
    for(const trackId of active)
      renderTrackStep(trackId,step,time,grooveEvents(activeGroove,step,
        Math.floor(step/16)),layers,beat,sixteenth);
  }
  function beginTrackCrossfade(nextId){
    if(!context||!trackBuses||!musicOn||nextId===selectedTrack)return;
    const now=context.currentTime,start=now+.025,end=start+TRACK_FADE_SECONDS;
    const old=trackBuses[selectedTrack].gain;
    const incoming=trackBuses[nextId].gain;
    old.cancelScheduledValues(now);
    incoming.cancelScheduledValues(now);
    old.setValueAtTime(1,start);
    incoming.setValueAtTime(0,start);
    // AudioParam ramps are sample-accurate and preserve the global beat.
    // Some test shims lack linearRampToValueAtTime, hence the fallback.
    if(typeof old.linearRampToValueAtTime==='function'){
      old.linearRampToValueAtTime(0,end);
      incoming.linearRampToValueAtTime(1,end);
    }else{
      old.setTargetAtTime(0,start,.35);
      incoming.setTargetAtTime(1,start,.35);
    }
    crossfade={from:selectedTrack,to:nextId,endAt:end};
  }
  function finishTrackCrossfade(nextTime){
    if(!crossfade||nextTime<crossfade.endAt)return;
    selectedTrack=crossfade.to;
    crossfade=null;
    if(requestedTrack!==selectedTrack)beginTrackCrossfade(requestedTrack);
  }
  function setTrack(index){
    if(!Number.isInteger(index)||index<0||index>=GAMEPLAY_TRACKS.length)
      throw new RangeError('Unknown music track');
    requestedTrack=index;
    if(!musicOn){
      selectedTrack=index;crossfade=null;
      if(context&&trackBuses){
        for(let i=0;i<trackBuses.length;i++){
          const p=trackBuses[i].gain;
          p.cancelScheduledValues(context.currentTime);
          p.setValueAtTime(!cinematic&&!menuMusic&&i===index?1:0,context.currentTime);
        }
      }
      return index;
    }
    if(!cinematic&&!menuMusic&&!crossfade&&index!==selectedTrack)beginTrackCrossfade(index);
    return index;
  }
  function schedule(){
    if(!context||!musicOn||context.state!=='running')return;
    const now=context.currentTime;
    if(nextAt<now-.6)nextAt=now+.04;
    let max=0;
    while(nextAt<now+.22&&max++<7){
      finishTrackCrossfade(nextAt);
      scheduleStep(nextStep++,nextAt);
      nextAt+=60/currentTempo/4;
    }
  }
  function stopMusic(){
    musicOn=false;musicLevel=0;musicVolume=0;
    clearScheduler();
    score?.dispose();score=null;
    // OFF cancels any pending fade; next ON starts cleanly on the requested
    // theme without leaving muted channels running in the background.
    crossfade=null;selectedTrack=requestedTrack;
    if(context&&trackBuses){
      for(let i=0;i<trackBuses.length;i++){
        const p=trackBuses[i].gain;
        p.cancelScheduledValues(context.currentTime);
        p.setValueAtTime(i===selectedTrack?1:0,context.currentTime);
      }
    }
    if(musicBus&&context){
      musicBus.gain.cancelScheduledValues(context.currentTime);
      musicBus.gain.setTargetAtTime(0,context.currentTime,.025);
    }
  }
  function setMusicVolume(value){
    const normalized=clampAudioVolume(value);
    if(normalized===0){
      stopMusic();
      // A silent game must relinquish its audio session entirely.
      if(sfxVolume===0)releaseContext();
      return 0;
    }
    // Set before unlock: unmuting music must work even when SFX is also OFF.
    const previous=musicVolume;
    musicVolume=normalized;
    if(!unlock()){
      musicVolume=previous;
      return 0;
    }
    const wasMusicOn=musicOn;
    musicOn=true;
    musicLevel=normalized<=50?1:2;
    musicBus.gain.cancelScheduledValues(context.currentTime);
    // No restarting the melody: move just the gain while the same scheduler
    // continues. 50% equals the former ON gain; 100% equals former LOUD.
    musicBus.gain.setTargetAtTime(musicGainForVolume(normalized),
      context.currentTime,.06);
    if(!wasMusicOn){
      nextStep=0;
      activeGroove=grooveForTension(targetTension);
      smoothedTension=targetTension;
      currentTempo=requestedTrack>=THRILLER_START?
        thrillerTempoForGroove(activeGroove):tempoForGroove(activeGroove);
      selectedTrack=requestedTrack;crossfade=null;
      if(trackBuses){
        for(let i=0;i<trackBuses.length;i++){
          const p=trackBuses[i].gain;
          p.cancelScheduledValues(context.currentTime);
          p.setValueAtTime(!cinematic&&!menuMusic&&i===selectedTrack?1:0,context.currentTime);
        }
      }
    }
    startScheduler();
    return musicVolume;
  }
  // Preserve API compatibility for older callers and existing game tests.
  function setMusicLevel(level){
    if(!Number.isInteger(level)||level<0||level>2)
      throw new RangeError('Music volume must be OFF, ON or LOUD');
    setMusicVolume([0,50,100][level]);
    return musicLevel;
  }
  function setMusic(enabled){return setMusicLevel(enabled?1:0)>0;}
  function setSfxVolume(value){
    const wasMuted=sfxVolume===0;
    sfxVolume=clampAudioVolume(value);
    sfxOn=sfxVolume>0;
    if(sfxVolume===0&&!musicOn){
      // Do not keep an inactive AudioContext alive after both channels mute.
      releaseContext();
    }else if(sfxVolume>0&&wasMuted&&!context){
      // Re-enabling effects from the settings slider is a user gesture.
      // Restore the context here; ordinary muted taps never reach this path.
      unlock();
    }else if(context&&sfxBus){
      sfxBus.gain.cancelScheduledValues(context.currentTime);
      sfxBus.gain.setTargetAtTime(sfxGainForVolume(sfxVolume),
        context.currentTime,.035);
    }
    if(!sfxOn){releaseSweep();foley?.dispose();foley=null;}
    else syncEffects();
    return sfxVolume;
  }
  function setSfx(enabled){return setSfxVolume(enabled?100:0)>0;}
  function setTension(value,options={}){
    targetTension=Math.max(0,Math.min(1,Number.isFinite(value)?value:.12));
    if(options?.goalMet){
      // The goal has been reached: immediately resolve the target tension,
      // then descend one groove per beat with a faster, smooth tempo ramp.
      targetTension=.06;
      smoothedTension=.06;
      goalResolved=true;
    }
    score?.setRisk(targetTension);
    foley?.setRisk(targetTension);
    return targetTension;
  }
  function play(action){
    if(backgrounded||!action)return;
    if(action.type==='titleSwing'){
      if(scene!=='title'||!sfxOn||!context||context.state==='closed')return;
      sweep??=createTitleSweep(context,sfxBus);
      sweep.play(action.direction);
      return;
    }
    if(action.type==='curse'){
      if(!sfxOn||!foley)return false;
      foley.curse(action.id,action.short);
      return true;
    }
    score?.cue(action);
    const cue=effectForAction(action);
    if(!sfxOn||!cue||!context||context.state==='closed')return;
    // Gesture normally unlocks audio before the game state update.
    const time=context.currentTime+.006;
    const hit=(id,delay=0,gain=1)=>foley?.hit(id,time+delay,gain);
    if(['snap','bank','shield','burn','summon','discovery'].includes(cue)||action.jackpotTierGained)foley?.duck(time);
    if(cue==='burn'||(cue==='discovery'&&action.id==='burn')){
      const level=cue==='burn' ? .94 : .52;
      if(!hit('burn',0,level)){
        // Short paper strike and a broad flare for a cold decoder.
        blast(time+.046,.095,.14*level,sfxBus,6500);
        blast(time+.121,.44,.21*level,sfxBus,1500);
        blast(time+.31,.21,.046*level,sfxBus,4800);
      }
      return;
    }
    if(action.polarityReversed){
      if(!hit('polarity'))tone(880,time,.24,.105,'sine',sfxBus,220);
    }
    // A linked set can trigger several modifiers on one play. Keep the
    // first signature audible without layering several complete melodies.
    const active=action.modifiersApplied?.find(id=>Object.hasOwn(relicThemes,id));
    if(active){
      const notes=relicThemes[active];
      tone(notes[0]*2,time+.12,.24,.075,'triangle');
      tone(notes.at(-1)*2,time+.22,.32,.05,'sine');
    }
    const cardSound=action.type==='steer'||action.type==='flip';
    const dealt=cardSound&&hit(action.type,0,action.snap ? .67 : 1);
    const crossing=crossingCue(action);
    if(cardSound && Number.isFinite(action.to) && Number.isFinite(action.from)){
      const travel=Math.min(1,Math.abs(action.to-action.from)/10);
      const seat=time+(crossing ? crossing.impact/1000 : action.snap ? .58 : .38);
      if(crossing){
        // Let the bell's attack peak as the pin passes zero, including when
        // a FLIP also earns its separate JACKPOT fanfare.
        const latency=Math.min(.08,context.outputLatency || 0);
        crossingBell(context.currentTime + crossing.at/1000 - latency - .008,crossing.power);
        tone(680,seat,.15,.073,'triangle',sfxBus,470);
        tone(2070,seat,.18,.052,'sine',sfxBus,1980);
      }
      // A soft metallic slide, then a dry detent as the hub catches.
      if(travel)tone(640,time+.025,.18,.026*travel,'sine',sfxBus,940+360*travel);
      blast(seat,.035,.028+.026*travel,sfxBus,3400);
      tone(1290,seat,.07,.031+.018*travel,'sine',sfxBus,970);
      if(!action.snap && action.nearSnap){
        hit('chain',.22,.6);
        tone(314,time+.19,.33,.034,'triangle',sfxBus,282);
      }
    }
    switch(cue){
      case 'shuffle':
        if(!hit('shuffle')){
          for(let i=0;i<8;i++)blast(time+i*.04,.055,.088,sfxBus,2400+i*160);
          tone(215,time+.32,.12,.16,'triangle',sfxBus,110);
        }
        return;
      case 'shield':
        if(!hit('shield'))blast(time,.24,.11,sfxBus,1300);
        tone(220,time+.05,.27,.12,'triangle',sfxBus,440);
        tone(880,time+.27,.52,.066,'sine');
        return;
      case 'clockTick':
      case 'clockTock':{
        const hz=cue==='clockTick'?1280:870;
        blast(time,.026,.065,sfxBus,hz*2);
        tone(hz,time,.065,.075,'triangle',sfxBus,hz*.68);
        tone(hz*.25,time,.095,.07,'sine',sfxBus,hz*.17);
        return;
      }
      case 'clockCatch':
        blast(time,.09,.16,sfxBus,1750);
        tone(193,time,.16,.18,'triangle',sfxBus,47);
        tone(1270,time,.115,.055,'sine',sfxBus,1180);
        return;
      case 'throneImpact':
        blast(time,.48,.18,sfxBus,540);
        tone(120,time,.85,.18,'triangle',sfxBus,37);
        [73.42,110,146.83,174.61].forEach((hz,i)=>{
          tone(hz,time+.018*i,1.85,.076,'triangle',sfxBus,hz*.99);
        });
        return;
      case 'discovery':{
        // Short motifs in the existing score's register, through the same SFX bus.
        if(Object.hasOwn(relicThemes,action.id)){
          hit('seal',0,.46);
          relicThemes[action.id].forEach((hz,i)=>{
            const at=time+i*.108;
            tone(hz,at,.56,.15,'triangle');
            tone(hz*2.006,at,.35,.058,'sine');
          });
          return;
        }
        const notes={
          oracle:[1174.66,880,739.99,587.33],warden:[146.83,220,293.66],
          reaper:[146.83,138.59,73.42],daily:[110,110,164.81],
          endless:[220,146.83,110,73.42,55],J:[293.66,440,587.33],
          Q:[440,659.25,880,659.25],K:[146.83,220,293.66,440],
          codex:[587.33,739.99],market:[880,1174.66,1760],
          shield:[220,440],shuffle:[440,587.33,440],polarity:[587.33,293.66]
        }[action.id];
        if(!notes)return;
        notes.forEach((hz,i)=>tone(hz,time+i*.094,.38,.06,hz<300?'triangle':'sine',sfxBus,hz*.99));
        if(action.id==='reaper')blast(time,.34,.085,sfxBus,2150);
        return;
      }
      case 'gateRumble':{
        const heavy=action.gate;
        tone(110-heavy*13,time,.86,.13,'sawtooth',sfxBus,31);
        blast(time,.58,.13,sfxBus,480);
        for(let i=0;i<5;i++)tone(190-heavy*30,time+.08*i,.12,.05,'triangle',sfxBus,48);
        if(heavy===3)tone(58,time+.18,.85,.13,'triangle',sfxBus,24);
        return;
      }
      case 'homecoming':
        // Linn's two knocks, answered by the sunken bells as the windows light.
        for(const offset of [0,.265]){
          blast(time+offset,.065,.10,sfxBus,1300);
          tone(248,time+offset,.15,.2,'triangle',sfxBus,127);
          tone(623,time+offset,.07,.055,'sine',sfxBus,436);
        }
        [293.66,440,587.33,739.99,880].forEach((hz,index)=>{
          const at=time+.8+index*.27;
          tone(hz,at,2.45,.1,'sine',sfxBus);
          tone(hz*2.008,at,.85,.026,'sine',sfxBus);
          tone(hz*2.76,at,.42,.013,'sine',sfxBus);
        });
        return;
      case 'victory':
        [392,493.88,587.33,783.99].forEach((hz,i)=>{
          const at=time+i*.16;
          tone(hz,at,.67,.085,'triangle',sfxBus,hz);
          tone(hz*2,at,.4,.037,'sine',sfxBus,hz*2);
        });
        return;
      case 'dealCard':
        blast(time,.064,.048,sfxBus,3800);
        tone(420,time+.04,.045,.04,'triangle',sfxBus,170);
        return;
      case 'foresight':
        blast(time,.55,.045,sfxBus,4800);
        [587.33,880,1174.66].forEach((hz,i)=>{
          tone(hz,time+.09*i,.94,.052,'sine',sfxBus,hz*1.004);
          tone(hz*1.995,time+.1*i,.65,.017,'sine',sfxBus,hz*2);
        });
        return;
      case 'harvest':
        for(const dt of [0,.16]){
          blast(time+dt,.18,.11,sfxBus,dt?730:3200);
          tone(dt?129:312,time+dt,.32,.073,'sawtooth',sfxBus,dt?39:75);
        }
        tone(95,time+.18,.52,.19,'triangle',sfxBus,35);
        return;
      case 'forgeHit':
        blast(time,.25,.23,sfxBus,2400);
        tone(165,time,.34,.25,'triangle',sfxBus,38);
        [740,1047,1770,2510].forEach((hz,i)=>tone(hz,time+i*.009,.55-i*.065,.054,'sine',sfxBus,hz*.97));
        return;
      case 'summon':{
        const rank=royalRank(action.card)||action.id;
        const chord={J:[293.66,440,587.33],Q:[440,659.25,440],K:[146.83,220,293.66]}[rank]||[220,293.66,440];
        if(!hit('summon'))blast(time,.3,.13,sfxBus,780);
        chord.forEach((hz,i)=>tone(hz,time+.16+i*.13,.48,.114,'triangle'));
        tone(chord[2]*2,time+.83,.27,.062,'sine');
        break;
      }
      case 'flip':
        if(!dealt)blast(time,.115,.13,sfxBus,4600);
        tone(224,time+.23,.14,.108,'triangle',sfxBus,103);
        break;
      case 'steer':
        tone(370,time,.22,.103,'triangle',sfxBus,116);
        if(!crossing)tone(440,time+.193,.23,.063,'sine');
        break;
      case 'zero':
        // ZERO BREAK is a setback: falling dissonance and a collapsing ember,
        // deliberately not the ascending JACKPOT or winning fanfare.
        hit('zero',.08,.76);
        tone(493,time,.18,.062,'sawtooth',sfxBus,247);
        tone(311,time+.07,.24,.09,'triangle',sfxBus,116);
        blast(time+.11,.23,.095,sfxBus,810);
        for(const [i,hz] of [3760,2470,1530].entries()){
          const fracture=time+.143+i*.026;
          blast(fracture,.036,.14,sfxBus,hz);
          tone(hz,fracture,.117,.041,'sine',sfxBus,hz*.85);
        }
        tone(73,time+.2,.25,.075,'triangle',sfxBus,40);
        break;
      case 'snap':
        if(action.shielded){
          hit('block');
          tone(440,time+.24,.32,.128,'triangle',sfxBus,660);
          tone(880,time+.34,.46,.09,'sine');
          break;
        }
        if(!hit('snap'))blast(time+.22,.32,.28,sfxBus,1600);
        tone(174.61,time+.21,.48,.19,'triangle',sfxBus,42);
        break;
      case 'bank':{
        const amount=action.points||0;
        const hits=amount>=10000?6:amount>=1000?4:amount>=100?3:2;
        hit('bank',0,amount>=500?1:.78);
        for(let i=0;i<hits;i++){
          const at=time+.13+i*.079,base=[440,587.33,880,1174.66,1320,1760][i];
          tone(base,at,.24,.087,'sine');
          tone(base*2.013,at,.094,.029,'sine');
        }
        tone(293.66,time+.62,.44,.091,'triangle');
        break;
      }
    }
    // These accents layer ON TOP of the normal FLIP / STEER / SNAP cue,
    // instead of replacing it. Protected SNAPs never get the devilish crack.
    for(const bonus of bonusAudioCuesForAction(action)){
      switch(bonus){
        case 'flipTier':
          const tier=Math.min(5,Math.max(0,(action.flipFactor||2)-2));
          tone([293.66,349.23,440,523.25,587.33,880][tier],time+.18,.26,.096,'triangle');
          break;
        case 'jackpot':{
          // Resolve the brass chord at the crown's ignition.
          [293.66,440,587.33,880,1174.66].forEach((hz,i)=>{
            const at=time+.105+i*.10;
            tone(hz,at,.4,.105,'triangle');
            tone(hz*2.01,at,.175,.032,'sine');
          });
          hit('seal',.42,.67);
          tone(146.83,time+.5,.58,.13,'triangle');
          break;
        }
        case 'potCrack':
          // Dissonant descending tritone at the break, followed by a low growl.
          tone(293.66,time+.23,.24,.067,'triangle',sfxBus,207.65);
          // Coins tumble out of the shattered Pot only on real loss.
          blast(time+.24,.22,.17,sfxBus,4300);
          tone(148,time+.28,.64,.11,'sawtooth',sfxBus,44);
          for(let i=0,n=lostCoinClinkCount(action);i<n;i++){
            const at=time+.32+i*(.045+(i%3)*.013);
            const pitch=1150+(i*307)%940;
            blast(at,.024,.023-i*.001,sfxBus,3150);
            tone(pitch,at,.13,Math.max(.018,.075-i*.006),'sine',sfxBus,pitch*.985);
          }
          break;
      }
    }
  }
  function suspend(){
    // A resume() on iPhone can resolve without restoring sound. Abandon the
    // old context on backgrounding, and recreate it only on a real gesture.
    backgrounded=true;
    releaseContext();
  }
  function resume(){
    // Visibility/focus alone cannot reliably unlock Web Audio on iOS.
    // The global pointer/touch handler calls unlock() on the first tap.
    backgrounded=false;
  }
  function restart(){
    // Even the manual recovery button must be inert when audio is muted.
    if(musicVolume===0&&sfxVolume===0)return false;
    // Explicit emergency recovery when WebKit keeps output silent despite
    // reporting "running" (there is no reliable Web Audio silence detector).
    releaseContext();
    backgrounded=false;
    return unlock();
  }
  function dispose(){
    backgrounded=true;
    stopMusic();
    releaseContext();
  }
  return {unlock,play,setScene,setMusic,setMusicLevel,setMusicVolume,
    setSfx,setSfxVolume,setTension,setTrack,setCinematic,setAtmosphere,suspend,resume,restart,dispose,
    get menuMusic(){return menuMusic;},
    get cinematic(){return cinematic;},
    get tension(){return targetTension;},
    get trackId(){return requestedTrack;},
    get trackName(){return GAMEPLAY_TRACKS[requestedTrack].name;},
    get crossfading(){return !!crossfade;},
    get musicLevel(){return musicLevel;},
    get musicVolume(){return musicVolume;},
    get sfxVolume(){return sfxVolume;},
    get currentTempo(){return currentTempo;},
    get grooveLevel(){return activeGroove;},
    get grooveName(){return MUSIC_GROOVES[activeGroove].name;},
    get musicOn(){return musicOn;},get sfxOn(){return sfxOn;}};
}
