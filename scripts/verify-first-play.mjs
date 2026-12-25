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
    page.on('pageerror',e=>errors.push(e.message));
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
    assert.equal(await page.$$eval('.openingPair button',els=>els.length),2);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/hand'+width+'.jpg'});
    await page.tap('.openingPair button:'+(width===390?'last':'first')+'-child');
    if(!reduced){
      await page.waitForSelector('.flipIntro.zoom .flip:disabled');
      await page.waitForSelector('.flipIntro.land .weld');
    }
    await page.waitForSelector('.machine .flip:enabled');
    assert.equal((await save()).encounter.engineState.deal.S,width===390?4:3);
    await page.tap('.machine .flip');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===1,{},key);
    const started=await save();
    await page.reload();
    await page.waitForSelector('.machine.gate1');
    assert.equal(await page.$('.cover'),null);
    assert.deepEqual(await save(),started);
    for(const n of [2,3]){
      await page.waitForSelector('.machine .flip:enabled');
      await page.tap('.machine .flip');
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===n,{},key,n);
    }
    await page.waitForSelector('.machine .bank:enabled');
    await page.tap('.machine .bank');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.T>=60,{},key);
    const banked=await save();
    await page.setOfflineMode(false);
    await page.goto(base+'?opening=1');
    await checkCover();
    await page.tap('.cover .play');
    await page.waitForSelector('.machine.gate1');
    assert.deepEqual(await save(),banked);
    assert.deepEqual(errors,[]);
    console.log(width,height,'opening, first FLIP, resume and isolated preview OK');
    await context.close();
  }
} finally {await browser.close();}
