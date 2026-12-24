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
  page.setDefaultTimeout(8000);
  const capture=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+'.png'});
  };
  const controls=()=>page.$$eval('.os8-abilities button',els=>els.map(b=>b.querySelector('span').textContent));
  await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  // Record short phases at DOM commit, even on a busy browser where a
  // round-trip through Puppeteer can be longer than the animation itself.
  await page.evaluateOnNewDocument(()=>{
    const trace=window.revealTrace={};
    const observer=new MutationObserver(()=>{
      const row=document.querySelector('.machine .os8-abilities');
      if(!row)return;
      trace.initialSummon??=!!document.querySelector('.os8-summon');
      const summon=document.querySelector('.os8-summon[data-arriving]');
      if(summon){
        trace.summonAnimation??=getComputedStyle(summon).animationName;
        if(summon.closest('.land')&&document.querySelector('.land .weld')){
          trace.summonImpact=getComputedStyle(summon).animationName;
          trace.solo=summon.disabled&&!row.querySelector('[data-arriving]');
        }
        return;
      }
      trace.initial??=Array.from(row.querySelectorAll('button > span'),el=>el.textContent);
      const arriving=row.querySelector('[data-arriving]');
      if(arriving&&row.closest('.zoom'))trace.animation=getComputedStyle(arriving).animationName;
      if(document.querySelector('.land .weld')){
        trace.impact=true;
        observer.disconnect();
      }
    });
    observer.observe(document,{childList:true,subtree:true});
  });
  await page.goto(base+'?showcase=1&gate=1');
  await page.waitForSelector('.board .flip');
  assert.deepEqual(await controls(),[]);
  for (const [level,id,labels] of [
    [2,'deck',['DECK']],
    [8,'shield',['SHIELD','DECK']],
    [12,'shuffle',['SHUFFLE','SHIELD','DECK']],
    [17,'polarity',['SHUFFLE','POLARITY','SHIELD','DECK']],
  ]) {
    const fixture=simulate({level,gate:1,gold:9000},'gate');
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.revealTrace.impact);
    const trace=await page.evaluate(()=>window.revealTrace);
    assert.deepEqual(trace.initial,labels.filter(label=>label!==id.toUpperCase()));
    assert.equal(trace.animation,'slam');
    await capture(id+'-impact');
    await page.waitForFunction((p,key)=>JSON.parse(localStorage.getItem(p)).seenScenes.includes(key),{},profile,'button:'+id);
    assert.deepEqual(await controls(),labels);
    const geometry=await page.$$eval('.os8-abilities button',buttons=>{
      const row=buttons[0].parentElement.getBoundingClientRect();
      const rects=buttons.map(el=>el.getBoundingClientRect());
      return {
        centered:Math.abs(rects[0].left+rects.at(-1).right-row.left-row.right)<1,
        slots:rects.every(r=>Math.abs(r.width-row.width/4)<1 && r.bottom<=innerHeight+1),
        touchable:rects.every((r,i)=>buttons[i].contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))),
      };
    });
    assert.deepEqual(geometry,{centered:true,slots:true,touchable:true});
    await capture(id);
    if(id==='deck'){
      await page.tap('.os8-history-button');
      await page.waitForSelector('.os8-revealed-dialog');
      await page.tap('.os8-history-close');
      assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).goldSpent,run),0);
    }
    if(id==='shield'){
      await page.tap('.os8-flip');
      await page.waitForSelector('.os8-ability-shield .finger');
      await page.tap('.os8-ability-shield');
      await page.tap('.tactic-confirm');
      await page.waitForSelector('.os8-ability-shield[data-armed]');
      assert.equal(await page.$('.os8-ability-shield .finger'),null);
    }
    await page.reload();
    await page.waitForSelector('.os8-abilities');
    assert.deepEqual(await controls(),labels);
    assert.equal(await page.$('[data-arriving],.weld,.os8-abilities .finger'),null);
    assert.deepEqual(await page.evaluate(()=>window.revealTrace.initial),labels);
    console.log(level,id,'entrance, layout and saved state OK');
  }
  for(const level of [7,8]){
    const fixture=simulate({level,gate:1,gold:9000,royals:['J']},'gate');
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction((p,l)=>{
      const seen=JSON.parse(localStorage.getItem(p)).seenScenes;
      return seen.includes('button:summon')&&(l!==8||seen.includes('button:shield'));
    },{},profile,level);
    const trace=await page.evaluate(()=>window.revealTrace);
    assert.equal(trace.initialSummon,false);
    assert.equal(trace.summonAnimation,'slam');
    assert.equal(trace.summonImpact,'heat');
    assert.equal(trace.solo,true);
    if(level===8)assert.equal(trace.impact,true);
    await page.reload();
    await page.waitForSelector('.os8-summon');
    assert.equal(await page.evaluate(()=>window.revealTrace.initialSummon),true);
    assert.equal(await page.$('[data-arriving]'),null);
    console.log(level,'Summon landing and persistence OK');
  }
  // Reduced motion skips the entire flight and still records the milestone.
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.setViewport({width:320,height:568,isMobile:true,hasTouch:true});
  for(const level of [2,8,12,17]){
    const fixture=simulate({level,gate:1,gold:0,royals:level===8?['J']:[]},'gate');
    fixture.run.wildInventoryStart={shield:0,shuffle:0,polarity:0};
    await page.evaluate((f,p,r)=>{
      localStorage.setItem(p,JSON.stringify(f.progress));
      localStorage.setItem(r,JSON.stringify(f.run));
    },fixture,profile,run);
    await page.goto(base);
    await page.waitForSelector('.os8-history-button');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).seenScenes.some(s=>s.startsWith('button:')),{},profile);
    assert.equal(await page.$('.os8-abilities .finger,.weld,[data-arriving]'),null);
    if(level===8){
      assert.ok(await page.$('.os8-summon'));
      assert.ok(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).seenScenes.includes('button:summon'),profile));
    }
    if(level>2){
      await page.tap(".os8-wild-action:enabled");
      await page.waitForSelector(".tactic-confirm:disabled");
      await page.tap(".os8-history-close");
    }
  }
  console.log('Instant reveals, empty inventory and low balance OK');
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
