// Run against a locally served standalone build in a disposable Chromium profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';

const base=process.argv[2]||'http://127.0.0.1:4173/';
const key='card-game-lab.overswing.journey.v1';
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]
});
try {
  for (const [width,height,reduced] of [[320,568,false],[390,844,false],[430,932,true]]) {
    const context=await browser.createBrowserContext();
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});
    page.setDefaultTimeout(15000);
    await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
    const save=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const checkCover=async()=>{
      await page.waitForSelector('.cover .play',{visible:true});
      await page.$eval('.sanctuary img',el=>el.decode());
      assert.equal(await page.$$eval('.altarCard svg',els=>els.length),2);
      assert.equal(await page.$$eval('.altarCard path[transform]',els=>els.length),6);
      assert.ok(await page.$eval('.cover .play',el=>{
        const r=el.getBoundingClientRect();
        return r.height>=44 && r.bottom<=innerHeight+1 && r.left>=0 && r.right<=innerWidth+1 &&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
    };
    await page.goto(base);
    await checkCover();
    const rotation=()=>page.$eval('.cathedralDial [style*="rotate"]',el=>el.style.transform);
    const a=await rotation();
    await new Promise(r=>setTimeout(r,290));
    assert.equal(a===await rotation(),reduced);
    assert.equal(await save(),null);
    if(width===390){
      await page.tap('.cover .os-audio-settings-trigger');
      await page.waitForSelector('.os-audio-modal');
      await page.tap('.os-audio-close');
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      await page.setOfflineMode(true);
      await page.reload();
      await checkCover();
    }
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/cover'+width+'.jpg'});
    await page.tap('.cover .play');
    await page.waitForSelector('.machine.gate1');
    if(!reduced){
      assert.ok(await page.$('.cover.entering'));
      assert.ok(await page.$eval('.machine',el=>el.inert));
      // A second rapid tap must not consume the tutorial's first FLIP.
      await page.touchscreen.tap(width/2,Math.floor(height*.89));
    }
    await page.waitForSelector('.cover',{hidden:true});
    assert.equal(await page.$eval('.machine',el=>el.inert),false);
    const first=await save();
    assert.ok(first.opening);
    assert.equal(first.encounter.engineState.deal.flips,0);
    assert.equal(await page.$('.machine .flip'),null);
    assert.equal(await page.$$eval('.openingHand button',els=>els.length),3);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/hand'+width+'.jpg'});
    for(const [i,id] of (width===390?[15,29,4]:[4,29,15]).entries()){
      const card='.openingHand [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      assert.equal(await page.$('.machine .flip, .tiers .FLIP'),null);
      if(i && process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/hand'+width+'-'+i+'.jpg'});
      await page.tap(card);
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.hand.length===n,{},key,2-i);
      if(i===0 && width===390) await page.reload();
    }
    const tap = async selector=>{
      await page.waitForSelector(selector,{visible:true});
      await page.waitForFunction(s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{},selector);
      if(selector.includes('claimGate'))await page.evaluate(()=>Promise.all(document.querySelector('.gateChoice').getAnimations().map(a=>a.finished)));
      await page.tap(selector);
    };
    const shot = async name=>{
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.jpg'});
    };
    const advance=async gate=>{
      await tap('.bank:enabled');
      await tap('.gateChoice[open] .claimGate');
      await tap('.result button.metal');
      await page.waitForSelector('.machine.gate'+gate);
    };
    await page.waitForSelector('.gate1 .bank:enabled');
    assert.equal(await page.$('.machine .flip, .tiers .FLIP, .JACKPOT'),null);
    await shot('bank');
    await advance(2);
    for(const id of [4,26]){
      const card='.openingHand [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      assert.equal(await page.$('.machine .flip, .tiers .FLIP, .JACKPOT'),null);
      await page.tap(card);
    }
    if(!reduced)await page.waitForSelector('.flipIntro.land .weld');
    await page.waitForSelector('.flip:enabled');
    await shot('draw');
    assert.equal(await page.$('.tiers .FLIP'),null);
    for(let i=1;i<=4;i++){
      await tap('.machine .flip:enabled');
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===n,{},key,i);
      if(i===1){
        if(!reduced)await page.waitForSelector('.firstFactor.land .weld');
        await page.waitForSelector('.firstFactor .flip:enabled');
        await shot('factor');
        const started=await save();
        await page.reload();
        await page.waitForSelector('.machine.gate2');
        assert.deepEqual(await save(),started);
        assert.equal(await page.$('.firstFactor.zoom'),null);
      }
      assert.equal(await page.$('.tiers .JACKPOT'),null);
    }
    await page.waitForSelector('.gate2 .bank:enabled');
    await shot('limit');
    await advance(3);
    await tap('.gate3 .flip:enabled');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===1,{},key);
    assert.equal(await page.$('.tiers .JACKPOT'),null);
    await tap('.gate3 .flip:enabled');
    if(!reduced)await page.waitForSelector('.firstJackpot.land .weld');
    await page.waitForSelector('.firstJackpot .JACKPOT');
    await page.waitForSelector('.gate3 .bank:enabled');
    await shot('jackpot');
    for(const id of [6,29,18])await tap('.fan [data-hand-card="'+id+'"]:enabled');
    await tap('.gate3 .bank:enabled');
    await page.waitForSelector('.gateChoice[open]');
    const banked=await save();
    assert.ok(banked.encounter.engineState.deal.T>=450);
    await tap('.claimGate');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.phase==='won',{},key);
    const won=await save();
    await page.setOfflineMode(false);
    await page.goto(base+'?opening=1');
    await checkCover();
    await page.tap('.cover .play');
    await page.waitForSelector('.machine.gate1');
    assert.deepEqual(await save(),won);
    assert.deepEqual(errors,[]);
    console.log(width,height,'all three gates, resume and isolated preview OK');
    await context.close();
  }
} finally {await browser.close();}
