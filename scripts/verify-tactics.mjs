// Run against a served production build in a disposable Chromium profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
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
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  const read=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const tap=async sel=>{await page.waitForSelector(sel,{visible:true});await page.tap(sel)};
  const capture=async name=>{
    await new Promise(r=>setTimeout(r,300));
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  await page.goto(base+'?showcase=12&gate=1');
  for(const [id,width,height,stock,gold,cost] of [
    ['shield',390,844,1,9000,200],['shuffle',360,640,0,9000,500],
    ['polarity',320,568,0,9000,800],['shield',430,932,0,1099,1100]
  ]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const fixture=simulate({level:12,gate:3,gold},'gate');
    fixture.progress.wildInventory[id]=fixture.run.wildInventoryStart[id]=stock;
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base);
    const button='.os8-ability-'+id;
    await page.waitForSelector(button);
    await capture('bar'+width);
    await tap(button);
    await page.waitForSelector('.tactic-confirm');
    const amount=await page.$eval('.tactic-confirm .os-gold-amount-value',el=>el.textContent);
    assert.equal(amount,cost.toLocaleString('en-US'));
    await tap('.os8-history-close');
    assert.equal((await read(run)).goldSpent,0);
    await tap(button);
    if(id==='polarity'){
      assert.ok(await page.$('.tactic-confirm:disabled'));
      await tap('.tactic-cards button');
      assert.equal((await read(run)).goldSpent,0);
    }
    await capture(id+width);
    assert.equal(await page.$eval('.deck-shade',el=>el.scrollHeight-el.clientHeight),0);
    if(gold<cost){
      assert.ok(await page.$('.tactic-confirm:disabled'));
      await tap('.os8-history-close');
      assert.equal((await read(profile)).lifetimeGold,gold);
      console.log(id,'low balance OK');
      continue;
    }
    await tap('.tactic-confirm:enabled');
    await page.waitForSelector('.tactic-confirm',{hidden:true});
    await page.waitForFunction((p,n)=>JSON.parse(localStorage.getItem(p)).lifetimeGold===n,{},profile,gold-cost);
    await page.reload();
    await page.waitForSelector(button+':disabled');
    const saved=await read(profile);
    assert.equal(saved.lifetimeGold,gold-cost);
    assert.equal(saved.wildInventory[id],0);
    assert.equal(saved.wildPurchases[id]||0,stock?0:1);
    assert.deepEqual((await read(run)).wildUsedIds,[id]);
    console.log(id,cost,'approval and reload OK');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
