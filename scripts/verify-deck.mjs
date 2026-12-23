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
  page.setDefaultTimeout(6000);
  const shot=async name=>{
    await new Promise(r=>setTimeout(r,350));
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  await page.goto(base+'?showcase=4&gate=3');
  for(const [width,height,gold] of [[390,844,15576],[320,568,9000],[430,932,9000],[360,640,0]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    const fixture=simulate({level:4,gate:3,gold},'gate');
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base);
    await page.waitForSelector('.os8-history-button');
    await page.tap('.os8-history-button');
    await page.waitForSelector('.os8-reveal-all');
    await shot('offer'+width);
    const count=await page.$eval('.deck-count b',b=>Number(b.textContent));
    assert.equal(await page.$('.os8-revealed-card'),null);
    assert.equal(await page.$eval('.os8-reveal-all',b=>b.disabled),!gold);
    if(!gold)continue;
    const price=await page.$eval('.os8-reveal-all .os-gold-amount-value',b=>Number(b.textContent.replace(',','')));
    await page.tap('.os8-reveal-all');
    await page.waitForSelector('.os8-revealed-gallery');
    await shot('paid'+width);
    assert.equal(await page.$$eval('.os8-revealed-card',c=>c.length),count);
    const layout=await page.$$eval(".os8-revealed-card",els=>{
      const cards=els.map(el=>el.getBoundingClientRect());
      const last=cards.filter(r=>r.top===cards.at(-1).top);
      return {columns:cards.filter(r=>r.top===cards[0].top).length,
        centered:Math.abs(last[0].left+last.at(-1).right-innerWidth)<2,
        visible:cards[0].top>0&&cards.at(-1).bottom<=innerHeight};
    });
    assert.deepEqual(layout,{columns:6,centered:true,visible:true});
    const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),run);
    assert.equal(stored.revealGoldSpent,price);
    assert.equal(stored.revealPurchaseCount,1);
    await page.tap('.os8-history-close');
    await page.waitForSelector('.deck-shade',{hidden:true});
    await page.tap('.os8-history-button');
    await page.waitForSelector('.os8-revealed-gallery');
    assert.equal(await page.$('.os8-reveal-all'),null);
    console.log(width,count,price,'OK');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
