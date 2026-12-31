// Run against a served production build in a disposable Chromium profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {heroCost} from '../src/external/campaignBalance.js';
import {rites} from '../src/premium/recruitment.js';
import {simulate} from '../src/studio/simulator.js';

const base=process.argv[2]||'http://127.0.0.1:4173/';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
});
const profile='card-game-lab.overswing.journey-profile.v1';
const run='card-game-lab.overswing.journey.v1';
try {
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const wait=ms=>new Promise(done=>setTimeout(done,ms));
  async function capture(id){
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+id+'.png'});
  }
  for(const [level,id,width,height] of [[11,'oracle',390,844],[2,'warden',320,568],[21,'reaper',430,932]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.goto(base+'?showcase='+level+'&hero='+id);
    await page.waitForSelector('.riteBuy:enabled');
    await wait(800);
    await capture(id);
    await page.tap('.riteBuy');
    await page.waitForSelector('.rite[data-claimed]');
    await wait(480);
    await capture(id+'-claimed');
    await page.tap('.riteBuy');
    await page.waitForSelector('.trail');
    console.log(id,'claimed');
  }
  const load=async fixture=>{
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base);
  };
  const read=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const tap=async sel=>{
    await page.waitForSelector(sel,{visible:true});
    await page.tap(sel);
  };
  await page.setViewport({width:360,height:740,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  for(const gold of [500,8500]){
    const fixture=simulate({level:10,gold},'won');
    fixture.progress.seenScenes=[];
    await load(fixture);
    await page.waitForSelector('.riteBuy');
    const before=(await read(profile)).lifetimeGold;
    assert.equal(await page.$eval('.riteBuy',b=>b.disabled),before<rites.oracle.price);
    if(before<rites.oracle.price){
      await capture('poor');
      await tap('.riteLater');
    }else{
      await tap('.riteBuy');
      await page.waitForSelector('.rite[data-claimed]');
      await tap('.riteBuy');
    }
    await page.waitForSelector('.trail:not([inert]) .trailPlay');
    const afterHire=before<rites.oracle.price?before:before-rites.oracle.price;
    assert.equal(await read(run),null,'hero choice started Level 11 without a tap');
    assert.equal((await read(profile)).lifetimeGold,afterHire,'map arrival charged the level fee');
    await tap('.trailPlay');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.levelNumber===11,{},run);
    const saved=await read(profile),next=await read(run);
    assert.equal(next.heroId,before<rites.oracle.price?'warden':'oracle');
    assert.equal(next.goldStart,afterHire);
    assert.equal(saved.lifetimeGold,next.goldStart-heroCost[next.heroId]);
    console.log('Victory → level 11',before,next.heroId,next.goldStart);
  }
  const camp=simulate({level:21,gold:2000+rites.reaper.price},'map');
  camp.progress.seenScenes=['market','codex','sets'];
  await load(camp);
  await tap('[data-tab=heroes]');
  await tap('.hallCompany button:nth-child(3)');
  await wait(350);
  await capture('hall');
  await tap('.hallAction');
  await tap('.riteBuy:enabled');
  await page.waitForSelector('.rite[data-claimed]');
  await tap('.riteBuy');
  await page.waitForSelector('.hallCompany');
  assert.equal((await read(profile)).lifetimeGold,2000);
  await page.reload();
  await tap('[data-tab=heroes]');
  await tap('.hallCompany button:first-child');
  await tap('.hallAction');
  await tap('[data-tab=heroes]');
  await tap('.hallCompany button:nth-child(3)');
  await tap('.hallAction');
  await page.waitForSelector('.trail');
  const hired=await read(profile);
  assert.equal(hired.heroId,'reaper');
  assert.equal(hired.lifetimeGold,2000);
  console.log('Hall recruitment, reload and free switching OK');
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  const board=simulate({level:2},'gate');
  board.progress.seenScenes.push('lesson:snap');
  const deal=board.run.encounter.engineState.deal;
  deal.W=9;
  deal.deck.splice(deal.pos,2,8,29);
  await load(board);
  await page.waitForSelector('.machine[data-welcome]');
  await tap('[data-lesson=burn] .lessonPause button[aria-disabled=false]');
  await tap('.os8-flip');
  await wait(1200);
  await tap('.os8-flip:enabled');
  await page.waitForSelector('.wardenReady');
  await wait(1000);
  await capture('guard');
  const target=(await read(run)).encounter.effectiveTarget;
  await tap('.os8-bank:enabled');
  await page.waitForSelector('.loadout-details[data-spent]');
  await wait(350);
  await capture('saved');
  const after=(await read(run)).encounter;
  assert.equal(after.effectiveTarget,target);
  assert.equal(after.engineState.deal.handCap,deal.handCap);
  console.log('Warden arrival, guard and target OK');
  const harvest=simulate({level:21,heroId:'reaper'},'gate');
  harvest.progress.ownedHeroIds=['warden','reaper'];
  const hand=harvest.run.encounter.engineState.deal;
  hand.S=7;
  hand.hand[0]=28;
  hand.plays=1;
  hand.pot=[6];
  await load(harvest);
  await tap('.fan button:enabled');
  await page.waitForFunction(()=>document.querySelector('.loadout-change')?.textContent.includes('Pot +3'));
  await capture('harvest');
  assert.equal((await read(run)).encounter.challenge.heroCount,1);
  console.log('Reaper activation OK');
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
