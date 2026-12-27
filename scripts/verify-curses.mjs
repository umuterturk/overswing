// Run against a served production build in a disposable browser profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {simulate} from '../src/studio/simulator.js';
import {journeyRules} from '../src/external/overswingJourney.js';
import {curseView,rangeLabel} from '../src/external/overswingCurses.js';

const base=process.argv[2] || 'http://127.0.0.1:4173/';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]
});
const key='card-game-lab.overswing.journey.v1';
const errors=[];
try {
  const p=await browser.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.goto(base);
  const count=sel=>p.$$eval(sel,els=>els.length);
  const shot=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:92});
  };
  for(let level=16;level<=30;level++){
    const width=[320,390,430][level%3];
    await p.setViewport({width,height:width===320?568:width===390?844:932,isMobile:true,hasTouch:true});
    await p.emulateMediaFeatures([{name:'prefers-reduced-motion',value:level>24?'reduce':'no-preference'}]);
    const {run,progress}=simulate({level,gate:3,royals:['J','Q','K']},'gate');
    const d=run.encounter.engineState.deal;
    const id=d.curse?.id;
    // Isolate departures so each tap exercises a visible consequence.
    const [S,card]=({
      chains:[3,24], heavy:[2,24], scale:[-6,22], abyss:[4,24],
      scar:[9,5], crown:[0,2], walls:[0,1], heat:[0,2]
    })[id]||[0,1];
    d.S=S;
    d.hand[0]=card;
    if(id==='walls')d.curse.moves=5;
    if(id==='crown'){d.hand[1]=48;d.crownBonus=100;}
    if(id==='heat')d.deck[d.pos]=2;
    await p.evaluate((key,run,progress)=>{
      localStorage.setItem(key,JSON.stringify(run));
      localStorage.setItem('card-game-lab.overswing.journey-profile.v1',JSON.stringify(progress));
    },key,run,progress);
    await p.goto(base);
    await p.waitForSelector('.machine[data-level="'+level+'"]');
    await p.evaluate(()=>document.fonts.ready);
    assert.equal(await p.$eval('.machine',el=>el.dataset.curse),id);
    const range=()=>p.$eval('.loadout-limit span',el=>el.textContent);
    assert.equal(await range(),'LIMIT '+rangeLabel(curseView(d,journeyRules(run))));
    if(id==='chains')assert.equal(await count('.sealedSlot'),2);
    if(id==='abyss')assert.ok(await count('.fan button:first-child .abyss'));
    if(id==='heavy')assert.ok(await count('[data-shallow]'));
    if(id==='scale')assert.ok(await count('.fan button:first-child.unsafe'));
    if(id==='crown')assert.ok(await count('.curseMark.crown'));
    await shot('start'+level);
    const tap=async (sel,n)=>{
      await p.waitForSelector(sel+':enabled');
      await p.tap(sel);
      await p.waitForFunction((key,n)=>JSON.parse(localStorage.getItem(key)).encounter.engineState.deal.curse?.moves===n,{},key,n);
      await p.waitForSelector('.boardMotion',{hidden:true});
      return p.evaluate(key=>JSON.parse(localStorage.getItem(key)).encounter.engineState,key);
    };
    if(id){
      const state=await tap(id==='heat'?'.os8-flip':'.fan button:first-child',d.curse.moves+1);
      const next=state.deal;
      if(id==='chains'){
        // The current Level 25 rite fixes both locks for the full gate.
        assert.ok(state.lastAction.swung);
        assert.equal(next.curse.locked,d.curse.fixed ? 2 : 1);
        assert.equal(await count('.sealedSlot'),next.curse.locked);
      }
      if(id==='scale')assert.equal(state.lastAction.snap,true);
      if(id==='abyss')assert.equal(state.lastAction.zeroBreak,true);
      if(id==='scar')assert.equal(await count('.sealedSlot.scar'),1);
      if(id==='crown')assert.equal(next.crownBonus,80);
      if(id==='heavy')assert.equal(next.W,0);
      if(id==='heat'||id==='walls'){
        assert.equal(await range(),'LIMIT ←'+(journeyRules(run).snapLimit-1)+'→');
        if(id==='heat'){
          await tap('.fan button:first-child',2);
          assert.equal(await range(),'LIMIT ←'+journeyRules(run).snapLimit+'→');
        }
      }
      await shot('end'+level);
    }
    assert.deepEqual(errors,[]);
    console.log(level,id||'rest',width,'OK');
  }
}finally{await browser.close();}
