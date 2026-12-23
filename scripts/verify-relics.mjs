import {startJourney,journeyRerollPrice} from '../src/external/overswingJourney.js';
import {simulate} from '../src/studio/simulator.js';
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import {preview} from 'vite';

const server=await preview({preview:{host:'127.0.0.1',port:0,open:false}});
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:process.env.CHROME_NO_SANDBOX?['--no-sandbox']:[]});
try{
 for(const [width,height,count,level] of [[461,768,1,4],[320,520,1,4],[390,844,2,4],[320,568,3,17],[430,932,3,17],[375,667,1,3],[844,390,2,4],[360,640,3,4]]){
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:width===390?'no-preference':'reduce'}]);

  // Use a fresh browser profile. Reproduce the campaign's short early offers
  // and a later boss offer with synergy hints, rerolls and all three tiers.
  const run=level===17
    ? {...simulate({level,gate:2,gold:9000},'gate').run,phase:'choosing_relic',shopForGate:2,
       relicIds:['jacks_lantern','bloodlust'],offeredRelicIds:['heart_of_the_furnace','burning_fuse','merchants_coin']}
    : startJourney(123,9000,level,[],{campaign:true,shopBeforeFirstGate:true,scoringVersion:1});
  if(count===1&&level===4)Object.assign(run,{shopForGate:2,relicIds:['swing_coil','vault_seal'],offeredRelicIds:['merchants_coin']});
  if(count===2)Object.assign(run,{shopForGate:1,relicIds:['swing_coil'],offeredRelicIds:['merchants_coin','vault_seal']});
  assert.equal(run.offeredRelicIds.length,count);
  const key='card-game-lab.overswing.journey.v1';
  await page.evaluateOnNewDocument((key,run,profile)=>{
    localStorage.setItem(key,JSON.stringify(run));
    localStorage.setItem('card-game-lab.overswing.journey-profile.v1',JSON.stringify(profile));
  },key,run,simulate({level},'map').progress);
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector('.draft-pick',{visible:true});
  await page.waitForSelector('.oe-sprite.lit');
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await document.querySelector('.oe-paint').decode();
  });
  await page.waitForNetworkIdle({idleTime:150});
  // Finish entrance animations without waiting on continuously pulsing glows.
  await page.evaluate(()=>Promise.all(document.getAnimations()
    .filter(a=>a.effect.getComputedTiming().iterations!==Infinity)
    .map(a=>a.finished.catch(()=>{}))));
  if(process.env.SHOTS)await new Promise(resolve=>setTimeout(resolve,400));
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/draft'+width+'.png'});
  const layout=await page.evaluate(()=>{
    const el=document.querySelector('.oe-intro-preparation');
    const cards=[...el.querySelectorAll('.draft-pick')];
    return {
      vertical:el.scrollHeight-el.clientHeight,
      overflow:el.scrollWidth-el.clientWidth,
      bottom:el.querySelector('.og-fight').getBoundingClientRect().bottom,
      icons:cards.map(b=>b.querySelector('.draft-medallion svg').dataset.icon),
      colors:cards.map(b=>getComputedStyle(b).getPropertyValue('--light')),
      hit:cards.every(b=>{
        const r=b.getBoundingClientRect();
        return r.height>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      })
    };
  });
  assert.equal(layout.vertical,0,JSON.stringify(layout));
  if(width===461){
    const panel='.oe-intro-preparation';
    // Force a space constraint, then restore normal layout.
    await page.$eval(panel,el=>el.style.height='160px');
    await page.waitForSelector(panel+'[data-rail]');
    await page.$eval(panel,el=>el.scrollTop=el.scrollHeight);
    await page.waitForFunction(sel=>parseFloat(document.querySelector(sel).style.getPropertyValue('--rail-top'))>0,{},panel);
    await page.$eval(panel,el=>el.style.removeProperty('height'));
    await page.waitForSelector(panel+'[data-rail]',{hidden:true});
  }
  assert.equal(layout.overflow,0);
  assert.ok(layout.bottom<=height,JSON.stringify(layout));
  assert.deepEqual(layout.icons,run.offeredRelicIds);
  assert.ok(layout.hit);
  if(level===17)assert.equal(new Set(layout.colors).size,3);
  if(width===430){
    await page.tap('.og-buy');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).rerollCount===1,{},key);
    const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    assert.equal(saved.goldSpent,journeyRerollPrice(run));
    assert.notDeepEqual(saved.offeredRelicIds,run.offeredRelicIds);
    await page.waitForSelector('.og-fight:enabled');
  }
  const skip=width===430||width>height;
  await page.tap(skip?'.og-fight':'.draft-pick');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).phase==='playing',{},key);
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(saved.encounterIndex,run.shopForGate);
  assert.deepEqual(saved.relicIds,skip?run.relicIds:[...run.relicIds,run.offeredRelicIds[0]]);
  console.log(width+'x'+height,count+' choices',skip?'skip':'equip','OK');
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();server.httpServer.close()}
