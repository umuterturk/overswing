// Actual UI path: a wrong but legal Gate 1 choice, recovered crossing,
// free decision after Gate 2 Flip, and early Bank in Gate 3.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
const base=process.argv[2]||'http://127.0.0.1:4173/';
const url=new URL(base);url.searchParams.set('opening','1');url.searchParams.set('decision','1');
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
  args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]});
try{
  for(const [width,height,reduced] of [[320,568,false],[390,844,false],[430,932,true]]){
    const context=await browser.createBrowserContext();
    try{
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(45000);
      await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:Number(process.env.MOBILE_DPR)||2});
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]);
      await page.goto(url.href);
      const card=id=>'.fan [data-hand-card="'+id+'"]:enabled';
      async function tap(selector){
        await page.waitForSelector(selector,{visible:true});
        await page.waitForFunction(s=>{const el=document.querySelector(s);if(!el||el.disabled)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{},selector);
        await page.tap(selector);
      }
      async function shot(name){if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+width+'-'+name+'.png'});}
      async function dismiss(id){await tap('.board[data-lesson="'+id+'"] .lessonPause[open] button[aria-disabled=false]');await page.waitForSelector('.lessonPause',{hidden:true});}
      async function enterNext(gate){
        // Gate 1 passage closes automatically. Its skip button can disappear mid-tap.
        // Gate 2 has an explicit claim; only paired Gate 1 auto-settles.
        if(gate===3)await tap('.gateChoice[open] .claimGate');
        await tap('.result button.metal');
        await page.waitForSelector('.machine.gate'+gate);
      }
      await tap('.cover .play');
      await page.waitForSelector('.cover',{hidden:true});
      await tap(card(25));
      await page.waitForSelector('.directionCue[open]');
      assert.equal(await page.$eval('.directionCue',el=>el.textContent),'Black moves left.');
      await shot('black');
      await tap(card(31));
      await tap(card(2));
      await page.waitForSelector('.directionCue[open]');
      assert.equal(await page.$eval('.directionCue',el=>el.textContent),'Red moves right.');
      await tap(card(11));
      await page.waitForSelector(card(3));await page.waitForSelector(card(23));
      assert.match(await page.$eval('.prompt',el=>el.textContent),/swing to the other side/i);
      assert.equal(await page.$('.swingPreview,.fan .finger'),null);
      await shot('real-choice');
      await tap(card(23));await tap(card(3)); // non-crossing, then return to -3
      await tap(card(20));await tap(card(4)); // recover with an earned crossing
      await dismiss('swing');
      await page.waitForSelector('.gate1 .bank:enabled .finger');
      await tap('.gate1 .bank:enabled');
      await enterNext(2);
      await page.waitForSelector(card(25));
      assert.equal(await page.$$eval('.gate2 .fan button:enabled',els=>els.length),4);
      await tap(card(0));await tap(card(10));
      await tap('.gate2 .flip:enabled');
      await page.waitForSelector(card(25));await page.waitForSelector('.gate2 .bank:enabled');
      assert.ok(await page.$('.gate2 .flip:enabled'));
      await shot('flip-choice');
      await tap('.gate2 .flip:enabled');
      await tap('.gate2 .bank:enabled');
      await enterNext(3);
      await page.waitForSelector(card(25));
      assert.equal(await page.$$eval('.gate3 .fan button:enabled',els=>els.length),4);
      await tap(card(25));
      await page.waitForSelector('.gate3 .flip:enabled .finger');
      assert.equal(await page.$$eval('.gate3 .fan .unsafe:enabled',els=>els.length),3);
      assert.match(await page.$eval('.gate3 .prompt',el=>el.textContent),/Try Flip/);
      await shot('escape');
      await tap('.gate3 .flip:enabled');
      await page.waitForSelector('.board[data-lesson=jackpot] .lessonPause[open] button[aria-disabled=false]');
      assert.deepEqual(await page.$$eval('.decisionProduct .factorName',els=>els.map(el=>el.textContent)),['SWING','FLIP','JACKPOT']);
      assert.match(await page.$eval('.lessonPause .potBreakdown',el=>el.textContent),/Pot 15 × 6 = 90 points to bank/);
      const labels=await page.$$eval('.decisionProduct .factorName',els=>els.map(el=>el.getBoundingClientRect().toJSON()));
      assert.ok(labels.slice(1).every((label,i)=>label.left>labels[i].right),'Factor labels must be separate');
      await shot('jackpot');
      await dismiss('jackpot');
      await page.waitForSelector('.gate3 .bank:enabled');
      assert.match(await page.$eval('.gate3 .prompt',el=>el.textContent),/Bank 90 safely, or risk/);
      await tap('.gate3 .bank:enabled');
      await page.waitForFunction(()=>document.querySelector('.gate3 .goal')?.textContent.includes('90'));
      assert.equal(await page.$('.brokenGate'),null,'Early Bank must not auto-complete the gate');
      assert.equal(await page.evaluate(()=>localStorage.getItem('card-game-lab.overswing.journey.v1')),null,'Temporary preview must not overwrite the save');
      assert.deepEqual(errors,[]);
      await shot('early-bank');
      console.log(width+'×'+height+' decision onboarding passed');
    }finally{await context.close();}
  }
}finally{await browser.close();}
