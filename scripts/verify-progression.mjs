// Run against the built release. Observe the actual animation on touch screens
// without seeking CSS timelines or calling the UI's completion handlers.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {bosses} from '../src/external/campaignBalance.js';
import {opponentForLevel} from '../src/external/overswingEnemies.js';
import {gameSession} from '../src/premium/showcase.js';

const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
const base=server.resolvedUrls.local[0];
const keys=['journey','journey-profile'].map(k=>'card-game-lab.overswing.'+k+'.v1');
const phones=[[320,568],[390,844],[430,932]];
const active='.trailProgress button[aria-current="step"]';
const settled='.trail:not([inert]) .trailPlay';

// Record the intermediate states even on a heavily loaded CI worker.
function observe(){
  const phases=window.phases=[];
  // Count the full-size buffers created during route preparation, including
  // allocations discarded before the first frame by a second save render.
  const surfaces=window.routeSurfaces=[];
  window.ImageData=class extends ImageData{
    constructor(...args){
      super(...args);
      surfaces.push([this.width,this.height]);
    }
  };
  const seen=new Set();
  const record=(name,selector,read=()=>true)=>{
    if(seen.has(name))return;
    const el=document.querySelector(selector);
    if(el){phases.push([name,read(el)]);seen.add(name);}
  };
  new MutationObserver(()=>{
    record('win','.triumph');
    record('map','.trail[inert]',el=>el.dataset.return);
    record('stamp','.conquering .conquestStamp',el=>el.closest('button').ariaLabel);
    record('arrival','.arriving [aria-current] .rivalWake',el=>el.dataset.rite||'normal');
    record('settled','.trail:not([inert])');
    record('started','.oe-intro,.oj-playing,.spoils');
  }).observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['inert','class']});
}

let browser;
try{
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
  });
  const page=await browser.newPage(),errors=[];
  page.setDefaultTimeout(16500);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  await page.evaluateOnNewDocument(observe);
  const wait=selector=>page.waitForSelector(selector,{visible:true});
  const tap=async selector=>{await wait(selector);await page.tap(selector);};
  const phases=()=>page.evaluate(()=>window.phases);
  const saved=()=>page.evaluate(keys=>keys.map(k=>JSON.parse(localStorage.getItem(k))),keys);
  const win=level=>page.goto(base+'?showcase='+level+'&result=won');
  for(const [index,next] of [3,5,7,10,15,20,25,30].entries()){
    const [width,height]=phones[index%phones.length];
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await win(next-1);
    const chapterChange=next===7||next===25;
    if(chapterChange)await tap('.storyNext');
    await wait(settled);
    const stages=await phases();
    assert.deepEqual(stages.map(([key])=>key),['win','map','stamp','arrival','settled']);
    assert.match(stages[2][1],new RegExp('^Level '+(next-1)+','));
    assert.equal(stages[3][1],bosses[next]?.[0]||'normal');
    const opponent=opponentForLevel(next);
    assert.equal(await page.$eval(active+' .rivalName',el=>el.textContent),opponent.name);
    await page.$eval(active+' img',async el=>el.decode());
    await page.$eval('.worldArt',el=>el.decode());
    const buffers=await page.$eval('.copperPipe',el=>window.routeSurfaces.filter(
      ([width,height])=>width===el.width&&height===el.height).length);
    assert.equal(buffers,chapterChange?2:1,'Prepare one pipe per terrain');
    assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(
      entry=>entry.initiatorType==='img'&&entry.name.includes('/last-flame-'))),false,
      'The gallery ignition illustration should be loaded only by its scene');
    assert.match(await page.$eval(settled,el=>el.textContent),new RegExp('CONTINUE CAMPAIGN\\s*LEVEL '+next+'\\b'));
    assert.equal(await page.$('.conquestMark,.rivalWake,.homecoming,.departing'),null);
    assert.ok(await page.$$eval('.trailHead .runDetails,.trailHead .os-audio-settings-trigger,.trailPlay',buttons=>
      buttons.length===3&&buttons.every(b=>{
        const r=b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      })));
    assert.deepEqual(await saved(),[null,null]);
    console.log(width+'px Level '+(next-1)+' → '+next+' OK, '+stages[3][1]);
  }

  // A tap on the transition can never fall through to the next level.
  await win(4);
  await tap('.toMap');
  await tap('.homecoming');
  await wait(settled);
  await tap('.trailHead .runDetails');
  assert.equal(await page.$$eval('.runSheet[open] .gateLine',rows=>rows.length),3);
  await tap('.runSheet .hallAction');
  await tap(active);
  await wait('.bossCard[open][data-level="5"]');
  assert.equal(await page.$('.oe-intro'),null);
  await tap('.bossCard[open] .bossPlay');
  await wait('.oe-intro');

  // A replay of an earlier level returns to the actual frontier with no
  // fabricated unlock, even when the replay is itself a chapter finale.
  const {progress}=gameSession('?showcase=16');
  const {run}=gameSession('?showcase=6&result=won');
  await page.evaluate((keys,values)=>keys.forEach((k,i)=>localStorage.setItem(k,JSON.stringify(values[i]))),
    keys,[run,progress]);
  await page.goto(base);
  await wait(settled);
  assert.deepEqual(await phases(),[['win',true],['map','replay'],['settled',true]]);
  assert.match(await page.$eval(active,b=>b.ariaLabel),/^Level 16,/);
  const [idle,profile]=await saved();
  assert.equal(idle,null);
  assert.deepEqual(profile.clearedChapterIds,progress.clearedChapterIds);
  await page.reload();
  await wait(settled);
  assert.deepEqual(await saved(),[idle,profile]);
  assert.deepEqual(errors,[]);
  console.log('Skip, run summary, boss card, replay and save restoration OK');
}finally{await browser?.close();await server.close();}
