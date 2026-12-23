import {rites} from './recruitment.js';
import GoldAmount from '../external/GoldCoin.jsx';
import Insignia from '../forge/Insignia.jsx';
import {OutcomeArt,RunDetails} from '../forge/Outcomes.jsx';
import {available} from '../studio/catalog.js';
import React,{useState} from 'react';
import {HEROES,heroFor} from '../external/overswingEncounters.js';
import {LAST_FLAME,LAST_FLAME_RELICS} from '../external/overswingJourneyContent.js';
import {journeyRunScore} from '../external/overswingJourney.js';
import RelicArt from './RelicArt.jsx';
import {builds,lore,masteryChapters} from './codex.js';
import './codex.css';
import './hall.css';
import Finishes from './Finishes.jsx';
import ThreeCrowns,{CrownTrial} from './ThreeCrowns.jsx';

const fmt=value=>(value||0).toLocaleString('en-US');
const relics=LAST_FLAME.relics;
const classes=[...new Set(relics.map(r=>r.archetype))];

export function Portrait({id}){
  return <span aria-hidden="true" className={'hallPortrait '+id}/>;
}
function Heroes({profile,frontier,onSelect}){
  const [focus,choose]=useState(profile.heroId||'warden');
  const hero=heroFor(focus),owned=profile.ownedHeroIds.includes(focus);
  const price=rites[focus].price;
  return <>
    <section className="hallCompany">
      {HEROES.filter(h=>frontier>=h.unlockLevel).map(h=><button key={h.id} aria-pressed={focus===h.id} onClick={()=>choose(h.id)}>
        <Portrait id={h.id}/>
        <b>{h.name}</b>
        <small>{!profile.ownedHeroIds.includes(h.id)?'RECRUIT':h.id===(profile.heroId||'warden')?'ACTIVE':'READY'}</small>
      </button>)}
    </section>
    <section className="heroBio" key={focus}>
      <h2>{hero.name}</h2>
      <p>{focus==='warden'?'A large BANK saves a hand slot and lowers the target.':
        focus==='oracle'?'Cross zero with FLIP to see the next card and lower the target.':
        'STEER across zero from ±6 or farther to add 3 to the pot and lower the target.'}
        {' '}{hero.limit===1?'Once':'Twice'} per gate.</p>
      <em>{({warden:'“I promised Linn I’d bring the fire home.”',oracle:'“I’ve seen the valley burn. I’ve seen it bloom.”',reaper:'“I know what waits for us in the ash.”'})[focus]}</em>
    </section>
    {!owned&&<div className="heroBalance">Balance <GoldAmount value={profile.lifetimeGold}/></div>}
    <button className="hallAction" onClick={()=>onSelect(focus)}>
      {!owned?<>REVIEW · <GoldAmount value={price}/></>:'TRAVEL AS '+hero.name.toUpperCase()}
    </button>
  </>;
}
function Trials({profile,onStart,frontier}){
  const today=new Date().toISOString().slice(0,10);
  const best=profile.dailyBest?.date===today?fmt(profile.dailyBest.score):'—';
  return <div className="hallTrials">
    <button onClick={()=>onStart('daily')}>
      <small>BEST {best} · {today} UTC</small>
      <b>DAILY TRIAL</b>
      <p>Three gates as the Warden. Everyone gets the same deal. Try again for a higher score.</p>
    </button>
    {available(frontier).endless&&<button onClick={()=>onStart('endless')}>
      <small>BEST {fmt(profile.endlessBest)} · {fmt(profile.endlessGates)} GATES</small>
      <b>ENDLESS</b>
      <p>Enter as the {heroFor(profile.heroId||'warden').name}. Carry six relics through ever harder waves. How far can you go?</p>
    </button>}
    <p>{available(frontier).endless?'Daily & Endless':'Daily'} · 1,500 gold, three Royals and one of each Wild. Spending lowers your score. Campaign gold stays safe.</p>
  </div>;
}

function Mastery({marks}){
  const moves={warden:'Guard',oracle:'FLIP',reaper:'±6'};
  return <aside className="heroMarks" aria-label="Hero mastery">
    <h2>Boss mastery</h2>
    {HEROES.map(hero=>{
      const earned=marks?.[hero.id]||[];
      return <div key={hero.id} className={earned.length===masteryChapters.length?'mastered':''}>
        <Portrait id={hero.id}/>
        <b>{hero.name}</b>
        <span className="masteryMove">{moves[hero.id]}
          {hero.id!=='warden'&&<svg role="img" aria-label="crossing" viewBox="0 0 20 12">
            <path d="M2 6H18M6 2L2 6 6 10M14 2L18 6 14 10" stroke="currentColor" strokeWidth="2" fill="none"/>
          </svg>}
          ×{hero.limit}
        </span>
        <div className="chapterMarks">{masteryChapters.map(chapter=>{
          const lit=earned.includes(chapter.numeral);
          return <i key={chapter.index} role="img" data-lit={lit||undefined}
            aria-label={hero.name+' · chapter '+chapter.numeral+' · '+(lit?'earned':'win a boss with all hero charges used')}>
            {chapter.numeral}
          </i>;
        })}</div>
      </div>;
    })}
  </aside>;
}

function BankRecord({record}){
  if(!record)return null;
  const stage=record.mode==='endless'?'Endless':record.mode==='daily'?'Daily':'LV '+record.level;
  return <footer className="setBank">Best BANK <b>{fmt(record.points)}</b> <span>{stage}</span></footer>;
}

function Codex({profile,onChange,locked,frontier}){
  const access=available(frontier);
  const [tab,setTab]=useState('relics');
  const [id,setId]=useState(null);
  const found=new Set(profile.codex?.found),known=new Set(profile.discoveredRelicIds);
  const relic=LAST_FLAME_RELICS[id],stat=profile.codex?.stats?.[id];
  if(relic)return <section className="relicPage">
    <RelicArt id={id}/>
    <small>{relic.rarity} · {relic.archetype}</small>
    <h2>{relic.title}</h2>
    <p>{relic.description}</p>
    <em>{lore[id]}</em>
    <small>RUNS {fmt(stat?.count)}　 BEST {fmt(stat?.best)}</small>
    <button className="hallAction" onClick={()=>setId(null)}>BACK TO COLLECTION</button>
  </section>;
  return <>
    <div className="hallTabs">
      <button aria-pressed={tab==='relics'} onClick={()=>setTab('relics')}>RELICS {known.size}/{relics.length}</button>
      {access.sets&&<button aria-pressed={tab==='builds'} onClick={()=>setTab('builds')}>SETS {found.size}/{builds.length}</button>}
      {access.styles&&<button aria-pressed={tab==='styles'} onClick={()=>setTab('styles')}>CARDS</button>}
    </div>
    {tab==='styles'?<Finishes frontier={frontier} profile={profile} onChange={onChange} locked={locked}/>:tab==='relics'?<div className="hallShelf">
      {classes.filter(group=>relics.some(r=>r.archetype===group&&known.has(r.id))).map(group=><section key={group}><small>{group}</small>
        <div>{relics.filter(r=>r.archetype===group).map(r=>
          <button key={r.id} data-rarity={r.rarity} className={known.has(r.id)?'':'sealed'}
            disabled={!known.has(r.id)} onClick={()=>setId(r.id)} aria-label={known.has(r.id)?r.title:'Undiscovered relic'}>
            {known.has(r.id)?<RelicArt id={r.id}/>:<Insignia kind="lock"/>}
          </button>)}</div>
      </section>)}
      <p>{known.size?'Tap a relic to read its story.':'Equip a relic to reveal its story.'}</p>
    </div>:<div className="buildList">
      {frontier>=masteryChapters[0].first&&<Mastery marks={profile.codex?.mastery}/>}
      <p>Carry all three in one run to earn a seal.</p>
      {builds.filter(b=>b.ids.some(key=>known.has(key)))
        .sort((a,b)=>Number(found.has(b.name))-Number(found.has(a.name))).map(b=><section key={b.name} className={found.has(b.name)?'earned':''}>
        <small>{found.has(b.name)&&<i className="codexSeal" role="img" aria-label="Seal earned" style={{backgroundPosition:(builds.indexOf(b)%3*50)+'% '+(Math.floor(builds.indexOf(b)/3)*100/3)+'%'}}/>}{b.ids.filter(key=>known.has(key)).length>=2?b.name:'Unknown set'}</small>
        <div>{b.ids.map(key=><button key={key} aria-label={known.has(key)?LAST_FLAME_RELICS[key].title:"Undiscovered relic"} disabled={!known.has(key)} onClick={()=>setId(key)}>
          {known.has(key)?<><RelicArt id={key}/>{LAST_FLAME_RELICS[key].title}</>:<Insignia kind="lock"/>}
        </button>)}</div>
        <BankRecord record={profile.codex?.bestBanks?.[b.name]}/>
        <p>{b.ids.filter(key=>known.has(key)).length>=2?b.hint:'Find another piece to reveal a hint.'}</p>
      </section>)}
    </div>}
  </>;
}

export default function Hall({view,profile,frontier,onChange,locked,onSelect,onStart,onClose,sound}){
  const [puzzle,setPuzzle]=useState(false);
  if(view==='trials'&&puzzle)return <ThreeCrowns sound={sound} onClose={()=>setPuzzle(false)}/>;
  return <main className={'forge hall '+view}>
    <div className="hallTitle">
      <button aria-label="Back to map" onClick={onClose}>‹</button>
      <h1><Insignia kind={view}/>{{heroes:'HEROES',trials:'TRIALS',codex:'CODEX'}[view]}</h1>
    </div>
    {view==='heroes'&&<Heroes profile={profile} frontier={frontier} onSelect={onSelect}/>}
    {view==='trials'&&<CrownTrial onClick={()=>setPuzzle(true)}/>}
    {view==='trials'&&<Trials frontier={frontier} profile={profile} onStart={onStart}/>}
    {view==='codex'&&<Codex frontier={frontier} profile={profile} onChange={onChange} locked={locked}/>}
  </main>;
}

export function TrialResult({run,profile,onContinue,onMenu}){
  const endless=run.mode==='endless',won=run.phase==='won';
  const [drop,setDrop]=useState(null);
  const swap=endless&&won&&run.relicIds.length===6;
  const total=(endless?(run.wave-1)*3:0)+run.completedEncounters.filter(e=>e.passed).length;
  return <main className="forge hall trialResult outcome" data-mode={run.mode}>
    <OutcomeArt scene={endless?'abyss':won?'treasure':'broken'} wave={run.wave}/>
    <div className="trialHero"><Portrait id={run.heroId}/>{heroFor(run.heroId).name}</div>
    <small>{endless?'ENDLESS · WAVE '+run.wave:'DAILY · '+run.dailyDate}</small>
    <h1>{won?endless?'WAVE CLEARED':'TRIAL COMPLETE':'THE FLAME FADES'}</h1>
    <h2>{fmt(journeyRunScore(run))}</h2>
    <small>{total} GATES · BEST {fmt(endless?profile.endlessBest:profile.dailyBest?.score)}</small>
    <div className="hallLoadout">{run.relicIds.map(id=>swap?
      <button key={id} aria-label={'Release '+LAST_FLAME_RELICS[id].title} aria-pressed={drop===id}
        onClick={()=>setDrop(id===drop?null:id)}><RelicArt id={id}/></button>:<RelicArt id={id} key={id}/>)}</div>
    {swap&&<p>{drop?'Release '+LAST_FLAME_RELICS[drop].title+' for a fresh pick. Tap again to keep.':'Keep all six, or tap one relic to replace it next wave.'}</p>}
    <button className="hallAction" onClick={()=>onContinue(drop||undefined)}>{endless&&won?'ENTER WAVE '+(run.wave+1):'TRY AGAIN'}</button>
    <div className="outcomeNav"><RunDetails run={run}/><button className="hallBack" onClick={onMenu}>{endless&&won?'END RUN & RETURN':'LEVEL MAP'}</button></div>
  </main>;
}
