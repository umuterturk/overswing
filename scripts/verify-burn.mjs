// Run against a locally served release in a disposable touch browser.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {simulate} from '../src/studio/simulator.js';
import {gameSession} from '../src/premium/showcase.js';
import {stepJourney} from '../src/external/overswingJourney.js';

const base=process.argv[2]||'http://127.0.0.1:4173/';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
});
const profile='card-game-lab.overswing.journey-profile.v1';
const run='card-game-lab.overswing.journey.v1';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const demo='?showcase=2&burn=1';
const button='.os8-ability-burn';
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(12000);
  const shot=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  const read=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const tap=async sel=>{
    await page.waitForSelector(sel,{visible:true});
    await page.tap(sel);
  };
  async function load(fixture){
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(button);
  }
  const fit=async ()=>{
    await wait(240);
    const geometry=await page.evaluate(()=>{
      const modal=document.querySelector('.deck-shade');
      return [modal.scrollHeight-modal.clientHeight,modal.scrollWidth-modal.clientWidth,
        [...modal.querySelectorAll('button')].every(b=>{
          const r=b.getBoundingClientRect();
          return r.width>=43&&r.height>=43&&r.top>=0&&r.bottom<=innerHeight+.5;
        })];
    });
    assert.deepEqual(geometry,[0,0,true]);
  };
  for (const [width,height,reduce] of [[390,844,false],[320,568,true],[360,640,false],[430,932,false]]){
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]);
    const saved=()=>page.evaluate(()=>[...Object.entries(localStorage)].filter(([k])=>k.includes('journey')).sort());
    const before=page.url()==='about:blank'?[]:await saved();
    await page.goto(base+demo,{waitUntil:'domcontentloaded'});
    const ready='[data-lesson=burn] .lessonPause button[aria-disabled=false]';
    await page.waitForSelector(ready);
    await page.waitForSelector('.burnEmblem [data-icon=burn]');
    await shot('intro-'+width);
    await tap(ready);
    assert.equal(await page.$eval('.fan [data-hand-card]',b=>b.dataset.handCard),'4');
    await tap(button);
    await fit();
    assert.equal(await page.$eval('.burnCards button[aria-pressed=true]',b=>b.dataset.burnCard),'4');
    assert.match(await page.$eval('.burnPreview',el=>el.textContent),/7 cards/);
    await shot('offer-'+width);
    await page.evaluate(()=>{
      window.fxTrace={started:false,flames:false,inert:false};
      const ob=new MutationObserver(()=>{
        const fx=document.querySelector('.cardBurn');
        if(!fx)return;
        window.fxTrace={started:true,flames:!!fx.querySelector('canvas'),inert:document.querySelector('.machine').inert};
        ob.disconnect();
      });
      ob.observe(document.body,{childList:true,subtree:true});
    });
    await tap('.burnConfirm:enabled');
    if(!reduce){
      await wait(220);
      await shot('burning-'+width);
    }
    await page.waitForSelector('.fan [data-hand-card="7"]');
    await page.waitForSelector('.cardBurn',{hidden:true});
    assert.deepEqual(await page.evaluate(()=>window.fxTrace),{started:true,flames:!reduce,inert:true});
    assert.deepEqual(await page.$$eval('.fan [data-hand-card]',els=>els.map(b=>Number(b.dataset.handCard))),[21,15,10,23,7,1,14]);
    assert.ok(await page.$(button+':disabled'));
    await wait(600);
    await shot('refill-'+width);
    await tap('.fan [data-hand-card="7"]');
    await page.waitForFunction(()=>document.querySelector('.os8-bank')?.textContent.includes('456'));
    assert.deepEqual(await saved(),before,'showcase wrote campaign progress');
    console.log(width,'preview, reveal, incineration, refill and 456 payout OK');
    const fixture=simulate({level:18,gate:1,gold:width===360?49:570},'gate');
    const d=fixture.run.encounter.engineState.deal;
    await load(fixture);
    await tap(button);
    await fit();
    assert.equal(await page.$$eval('.burnCards button',els=>els.length),d.hand.length);
    assert.ok(await page.$('.burnConfirm:disabled'));
    await tap('.burnCards button:nth-child(2)');
    await wait(175);
    await shot('selection-'+width);
    await tap('.os8-history-close');
    assert.equal((await read(run)).goldSpent,0);
    await tap(button);
    await tap('.burnCards button:nth-child(2)');
    if(width===360){
      assert.ok(await page.$('.burnConfirm:disabled'));
      await tap('.os8-history-close');
      assert.equal((await read(profile)).lifetimeGold,49);
      console.log('low wallet and cancel OK');
      continue;
    }
    // Immediate repeated confirmation must debit only one card and one fee.
    await page.$eval('.burnConfirm',b=>{b.click();b.click();});
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).lifetimeGold===520,{},profile);
    if(width!==430)await page.waitForSelector('.cardBurn',{hidden:true});
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector(button+':disabled');
    assert.equal(await page.$('.cardBurn'),null);
    const stored=await read(run),after=stored.encounter.engineState.deal;
    assert.deepEqual(after.hand,d.hand.filter((_,i)=>i!==1));
    assert.equal(after.pos,d.pos);
    assert.equal(stored.goldSpent,50);
    assert.equal((await read(profile)).lifetimeGold,520);
    console.log(width,'selection, confirm, single debit and reload OK');
  }
  const demoRun=gameSession(demo);
  const burned=stepJourney(demoRun.run,{type:'BURN',index:0,card:4});
  // Use genuine prior gate debits and advance via the normal shop entry.
  const gate=(r,i)=>stepJourney({...r,phase:'choosing_relic',shopForGate:i},{type:'SKIP_RELIC'});
  const second=gate(burned,1);
  const third=gate(stepJourney(second,{type:'BURN',index:0,card:second.encounter.engineState.deal.hand[0]}),2);
  for(const [r,price] of [[second,100],[third,150],[gate(demoRun.run,2),50]]){
    await load({...demoRun,run:r});
    assert.equal(await page.$eval(button+' .os-gold-amount-value',el=>Number(el.textContent)),price);
    await tap(button);
    assert.equal(await page.$eval('.burnConfirm .os-gold-amount-value',el=>Number(el.textContent)),price);
    await tap('.os8-history-close');
  }
  assert.deepEqual(errors,[]);
  console.log('Cross-gate prices, including a first Burn saved for Gate 3, OK');
} finally {await browser.close()}
