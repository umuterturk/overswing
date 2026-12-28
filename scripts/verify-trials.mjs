// Build first. Emulate touch in disposable browser profiles on the Pages path.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {simulate} from '../src/studio/simulator.js';

const keys=['journey','journey-profile'].map(id=>'card-game-lab.overswing.'+id+'.v1');
const tab='.trailTools [data-tab="daily"]';

async function inspect(hall) {
  await document.fonts.ready;
  const modes=[...hall.querySelectorAll('.trialMode')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motion=hall.getAnimations({subtree:true});
  if(reduced&&(motion.some(a=>a.effect.getTiming().iterations===Infinity)||hall.querySelector('canvas')))
    throw Error('Trials animate with reduced motion enabled');
  await Promise.allSettled(motion.filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished));
  const texture=new Image();
  texture.src=getComputedStyle(hall.querySelector('.trialArt')).backgroundImage.match(/url\("(.+?)"\)/)[1];
  await texture.decode();
  if(hall.scrollHeight>hall.clientHeight+1||hall.scrollWidth>hall.clientWidth+1)
    throw Error('Trials requires scrolling');
  let bottom=hall.querySelector('.hallTitle').getBoundingClientRect().bottom;
  for(const mode of modes) {
    const rect=mode.getBoundingClientRect();
    const label=mode.querySelector('b').textContent;
    if(rect.height<44||rect.left<0||rect.top<bottom-1||rect.right>innerWidth+1||rect.bottom>innerHeight+1)
      throw Error('Clipped or overlapping mode: '+label);
    bottom=rect.bottom;
    for(const fraction of [.15,.5,.9]) {
      const hit=document.elementFromPoint(rect.left+rect.width*fraction,rect.top+rect.height/2);
      if(mode.disabled||!mode.contains(hit))throw Error('Blocked tap on '+label);
    }
    let previousBottom=rect.top;
    for(const selector of ['.trialCopy','.trialRecord']) {
      const range=document.createRange();
      range.selectNodeContents(mode.querySelector(selector));
      const ink=range.getBoundingClientRect();
      if(!ink.width||ink.left<rect.left-1||ink.right>rect.right+1||ink.top<previousBottom-1||ink.bottom>rect.bottom+1)
        throw Error('Clipped '+label+' '+selector);
      previousBottom=ink.bottom;
    }
    if(!mode.querySelector('.trialArt')?.getBoundingClientRect().width)throw Error('Missing art: '+label);
  }
  return modes.map(mode=>mode.querySelector('b').textContent);
}

// Compare painted pixels across real frames, without seeking the animation timeline.
async function animate(canvases) {
  const snapshot=c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const initial=canvases.map(snapshot);
  const changed=canvases.map(()=>false);
  for(let i=0;i<8&&changed.includes(false);i++) {
    await new Promise(resolve=>setTimeout(resolve,160));
    canvases.forEach((c,n)=>{
      if(!changed[n])changed[n]=snapshot(c).some((v,j)=>v!==initial[n][j]);
    });
  }
  return changed;
}

async function check(browser,base,width,height) {
  const context=await browser.createBrowserContext();
  const p=await context.newPage();
  const errors=[];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const motion=value=>p.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
  const visible=s=>p.waitForSelector(s,{visible:true});
  const tap=async s=>{await visible(s);await p.tap(s);};
  const capture=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/trials-'+width+'-'+name+'.png'});
  };
  async function open(level,direct=false) {
    if(!direct)await tap(tab);
    await visible('.hall.trials .hallTitle h1');
    assert.equal(await p.$eval('.hallTitle h1',e=>e.textContent.trim()),'TRIALS');
    assert.deepEqual(await p.$eval('.hall.trials',inspect),level===13?
      ['THREE CROWNS','DAILY TRIAL']:['THREE CROWNS','DAILY TRIAL','ENDLESS']);
  }
  async function solve() {
    await tap('.crownTrial');
    for(let i=0;i<4;i++) {
      await tap('.crownTools button:last-child');
      await tap('.crownBoard [data-hint="true"]');
      if(await p.$('.crownResult'))break;
    }
    await visible('.crownBoard[data-result="win"] .crownResult');
    const score=await p.$eval('.crownResult strong',e=>e.textContent);
    await tap('.crownBoard [aria-label="Back to trials"]');
    return score;
  }
  try {
    await p.setViewport({width,height,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await motion('reduce');
    await p.goto(base+'?showcase=13');
    await visible(tab);
    const {progress}=simulate({level:29},'map');
    progress.dailyBest={date:new Date().toISOString().slice(0,10),score:8240,won:true};
    progress.endlessGates=21;
    const saves=['existing-run',JSON.stringify(progress)];
    await p.evaluate((keys,saves)=>keys.forEach((k,i)=>localStorage.setItem(k,saves[i])),keys,saves);
    await open(13);
    await capture('13');
    const previewBest=await solve();
    await tap('.hallTrials button:first-child');
    await visible('.oe-stage header span');
    assert.equal(await p.$eval('.oe-stage header span',e=>e.textContent),'DAILY TRIAL');

    await p.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    await p.setOfflineMode(true);
    await p.goto(base+'?showcase=29&trials=1');
    await open(29,true);
    await capture('29');
    await tap('.hallTitle button:first-child');
    await open(29);
    await tap('.hallTrials button:nth-child(2)');
    await visible('.oe-stage header span');
    assert.match(await p.$eval('.oe-stage header span',e=>e.textContent),/^ENDLESS · WAVE 1$/);
    assert.deepEqual(await p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys),saves);

    // Exercise actual saved records after leaving the temporary showcase.
    await p.evaluate(run=>localStorage.removeItem(run),keys[0]);
    await p.goto(base);
    await open(29);
    assert.ok(!await p.$eval('.crownTrial .trialRecord',(e,best)=>e.textContent.includes(best),previewBest),
      'Showcase wrote a Three Crowns score');
    const best=await solve();
    await motion('no-preference');
    await p.goto(base);
    await open(29);
    const scores=await p.$$eval('.trialMode .trialRecord',els=>els.map(e=>e.textContent));
    assert.ok(scores[0].includes(best),'Saved Three Crowns score missing');
    assert.match(scores[1],/8,240/);
    assert.match(scores[2],/21 gates/i);
    await visible('.trialMode canvas');
    assert.deepEqual(await p.$$eval('.trialMode canvas',animate),[true,true,true],'Every mode must animate');
    await capture('records');
    await tap('.hallTitle .os-audio-settings-trigger');
    await tap('.os-audio-close');
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' touch emulation OK: Trials layout, unlocks, modes, records, animation, offline and saves');
  } catch(error) {
    await capture('failure');
    console.error(width,p.url(),errors,await p.evaluate(()=>document.body.innerText.slice(0,300)));
    throw error;
  } finally {await context.close();}
}

if(process.env.SHOTS)await mkdir(process.env.SHOTS,{recursive:true});
const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]});
  for(const [w,h] of [[320,568],[390,844],[430,932]])await check(browser,server.resolvedUrls.local[0],w,h);
} finally {await browser?.close();await server.close();}
