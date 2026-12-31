// Serve dist locally and pass its URL, including the trailing slash.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import * as J from '../src/external/overswingJourney.js';
const base=process.argv[2]||'http://127.0.0.1:4173/';
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]});
const runKey='card-game-lab.overswing.journey.v1',profile='card-game-lab.overswing.journey-profile.v1';
const play=(r,type,index)=>J.stepJourney(r,{type:'PLAY',action:{type,index}});
let opening=J.startOpening(21);
for(const plays of [6,2]){
  for(let i=0;i<plays;i++)opening=play(opening,'steer',plays===2?1:0);
  if(plays===2)for(let i=0;i<2;i++)opening=play(opening,'flip');
  opening=J.stepJourney(play(opening,'bank'),{type:'FINISH_GATE'});
  opening=J.stepJourney(opening,{type:'SKIP_RELIC'});
}
opening=play(play(play(opening,'flip'),'flip'),'steer',0);
const early=play(play(J.stepJourney(J.levelPreview('?level=2',21).run,{type:'SKIP_RELIC'}),'flip'),'flip');
try{
 for(const [width,height] of [[320,568],[390,844],[430,932]]){
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  await page.setViewport({width,height,hasTouch:true,isMobile:true});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  const snap=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.jpg'});
  };
  await page.goto(base+'?level=14&market=1&gold=20000');
  await page.waitForSelector('.royalPerk');
  await page.evaluate(()=>document.fonts.ready);
  await snap('queen');
  await page.tap('.faceQ ~ button');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).purchasedRoyals?.includes('Q'),{},profile);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).lifetimeGold,profile),15500);
  await page.goto(base+'?level=23&market=1&gold=20000');
  await page.waitForSelector('.faceK');
  await page.tap('.faceK ~ button');
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).purchasedRoyals?.includes('K'),{},profile);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).lifetimeGold,profile),11000);
  for(const r of [opening,early]){
    await page.evaluate((k,v)=>localStorage.setItem(k,JSON.stringify(v)),runKey,r);
    await page.goto(base);
    if(r.opening){
      // The scripted crossing now beats the 100-point target. Bank is mandatory.
      await page.waitForSelector('.gate3 .bank:enabled');
      assert.match(await page.$eval('.tray .prompt',el=>el.innerText),/BANK TO WIN/);
      assert.equal(await page.$('.snapLesson,.fan button:enabled,.flip:enabled'),null);
      continue;
    }
    await page.waitForSelector('.snapLesson[open] button[aria-disabled=false]');
    await page.tap('.snapLesson button');
    await page.waitForSelector('.bankLesson',{visible:true});
    await snap('hint'+r.levelNumber+'-');
    assert.match(await page.$eval('.bankLesson',el=>el.innerText),/CROSS/);
    assert.match(await page.$eval('.os8-bank .bankReset',el=>el.innerText),/×1/);
    await page.tap('.fan .paper.recovery');
    await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.plays===n+1,{},runKey,r.encounter.engineState.deal.plays);
  }
  assert.deepEqual(errors,[]);
  console.log(width,'OK');
  await page.close();
 }
}finally{await browser.close();}
