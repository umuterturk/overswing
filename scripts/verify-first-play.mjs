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
    await page.evaluateOnNewDocument(()=>{
      window.impacts=[];
      new MutationObserver(()=>{
        const id=document.querySelector('.machine.land[data-lesson]:has(.weld)')?.dataset.lesson;
        if(id && !window.impacts.includes(id))window.impacts.push(id);
      }).observe(document,{childList:true,subtree:true});
    });
    await page.goto(base);
    try {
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
      // A second rapid tap must not consume the tutorial's first card.
      await page.touchscreen.tap(width/2,Math.floor(height*.89));
    }
    await page.waitForSelector('.cover',{hidden:true});
    assert.equal(await page.$eval('.machine',el=>el.inert),false);
    const first=await save();
    assert.ok(first.opening);
    assert.equal(first.encounter.engineState.deal.flips,0);
    assert.equal(await page.$('.machine .flip'),null);
    const tap = async selector=>{
      await page.waitForSelector(selector,{visible:true});
      await page.waitForFunction(s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));},{},selector);
      if(selector.includes('claimGate'))await page.evaluate(()=>Promise.all(document.querySelector('.gateChoice').getAnimations().map(a=>a.finished)));
      await page.tap(selector);
    };
    const shot = async name=>{
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.jpg'});
    };
    const dismiss = async (id,words)=>{
      const host='.board[data-lesson="'+id+'"]';
      const button=host+' .lessonPause[open] button[aria-disabled=false]';
      await page.waitForSelector(button);
      assert.match(await page.$eval(button,el=>el.innerText),words);
      if(!reduced)assert.ok(await page.evaluate(key=>window.impacts.includes(key),id));
      assert.equal(await page.$eval(host,el=>getComputedStyle(el).opacity),'1','Board must stay visible after impact');
      const before=await save();
      await shot(id+'-pause');
      // Dismiss over a real control to catch click-through and double actions.
      await page.touchscreen.tap(width/2,Math.floor(height*.9));
      await page.waitForSelector(host,{hidden:true});
      assert.deepEqual(await save(),before);
    };
    await page.waitForSelector('.board[data-lesson=goal] .goalCaption');
    assert.match(await page.$eval('.goalCaption',el=>el.innerText),/Reach 12 points/);
    assert.equal(await page.$('.fan button,.tiers button,.bank'),null);
    if(process.env.SHOTS&&!reduced)await new Promise(resolve=>setTimeout(resolve,420));
    await shot('objective');
    assert.deepEqual(await page.$$eval('.dial > g > g > text',ticks=>ticks.map(t=>t.textContent)),
      ['10','8','6','4','2','0','2','4','6','8','10']);
    const deal=width===390?[31,25,11,2,3]:[25,31,2,11,14];
    const moves=width===390?[-2,-8,-6,-3,1]:[-6,-8,-5,-3,2];
    for(const [i,id] of deal.entries()){
      const card='.holding .fan [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      // A non-scoring hand card still changes the readout. The first and
      // crossing cards alone must supply the subsequent scoring equation.
      const position = i ? moves[i-1] : 0;
      assert.equal(await page.$eval('.pinPosition b',el=>Number(el.textContent)),Math.abs(position));
      assert.equal(await page.$eval('.math',el=>el.getAttribute('aria-label')),
        i ? 'Position '+Math.abs(position)+' left' : 'Position zero');
      if (i) {
        const played = deal[i-1];
        const rank = played%10 + 1;
        const text = await page.$eval('.moveResult',el=>el.textContent);
        assert.equal(text,rank+'♥♦♠♣'[Math.floor(played/10)]+(i===1?' starts your pot.':' moves the pin only.'));
        assert.deepEqual((await save()).encounter.engineState.deal.pot,[deal[0]]);
      }
      assert.equal(await page.$('.machine .flip,.tiers button,.bank'),null);
      assert.equal(await page.$$eval('.holding .fan > *',els=>els.length),6);
      const direction=await page.$eval(card,el=>({
        arrow:Math.sign(el.querySelector('.moveArrow').getCTM().a),
        label:el.getAttribute('aria-label'),
        value:el.querySelector('.cardFace > text').textContent
      }));
      assert.equal(direction.arrow,id<20?1:-1);
      assert.equal(direction.value,String(id%10+1));
      assert.match(direction.label,id<20?/right/:/left/);
      assert.equal(await page.$$eval('.fan button:enabled',els=>els.length),2-i%2);
      assert.match(await page.$eval('.prompt',el=>el.innerText),i<2?/Black cards.*left/:i<4?/Red cards.*right/:/cross zero/);
      if(!i)assert.ok(await page.$('.fan .finger'));
      if(i===2)assert.equal(await page.$('.fan .finger'),null);
      assert.ok(await page.$eval('.instrument',el=>getComputedStyle(el).opacity==='1'));
      await shot('pair'+i+'-');
      await tap(card);
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.plays===n,{},key,i+1);
      const after=await save();
      assert.equal(after.encounter.engineState.deal.S,moves[i]);
      assert.equal(await page.$eval('.dial .needle text',el=>el.textContent),String(Math.abs(moves[i])));
      assert.match(await page.$eval('.furnace',el=>el.getAttribute('aria-label')),
        moves[i]<0?/Pendulum at \d+ left/:/Pendulum at \d+ right/);
      if(i===0 && width===390){
        await page.reload();
        await page.waitForSelector('.machine.gate1');
        assert.equal(await page.$('.goalCaption'),null);
        assert.deepEqual(await save(),after);
      }
    }
    await page.waitForSelector('.firstSwing .lessonPause');
    assert.equal(await page.$('.bank'),null);
    assert.equal((await save()).encounter.engineState.deal.W,1);
    assert.equal(await page.$('.pinPosition,.moveResult'),null);
    assert.equal(await page.$eval('.potBreakdown',el=>el.textContent),
      width===390?'2♣ + 4♥ = 6 in the pot':'6♠ + 5♦ = 11 in the pot');
    assert.deepEqual((await save()).encounter.engineState.deal.pot,[deal[0],deal[4]]);
    await dismiss('swing',/Cross zero/);
    await dismiss('bank',/Bank your points/);
    await page.waitForSelector('.gate1 .bank:enabled');
    assert.equal(await page.$('.machine .flip,.tiers .FLIP,.JACKPOT'),null);
    await shot('bank');
    await tap('.bank:enabled');
    await page.waitForSelector('.brokenGate');
    assert.equal((await save()).encounter.engineState.deal.T,width===390?12:22);
    assert.equal((await save()).completedEncounters[0].coin,60);
    if(!reduced){
      await page.waitForSelector('.passage button');
      await tap('.passage button');
    }
    await tap('.result button.metal');
    await page.waitForSelector('.machine.gate2');
    for(const id of [4,26]){
      const card='.holding .fan [data-hand-card="'+id+'"]:enabled';
      await page.waitForSelector(card);
      assert.equal(await page.$('.machine .flip, .tiers .FLIP, .JACKPOT'),null);
      await page.tap(card);
    }
    await dismiss('draw',/Flip to play/);
    await page.waitForSelector('.flip:enabled');
    await shot('draw');
    assert.equal(await page.$('.tiers .FLIP'),null);
    for(let i=1;i<=4;i++){
      await tap('.machine .flip:enabled');
      await page.waitForFunction((k,n)=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===n,{},key,i);
      if(i===1){
        await dismiss('factor',/same side/);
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
    await tap('.bank:enabled');
    await tap('.gateChoice[open] .claimGate');
    await tap('.result button.metal');
    await page.waitForSelector('.machine.gate3');
    await tap('.gate3 .flip:enabled');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).encounter.engineState.deal.flips===1,{},key);
    assert.equal(await page.$('.tiers .JACKPOT'),null);
    await tap('.gate3 .flip:enabled');
    await dismiss('jackpot',/Flip across zero/);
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
    } catch(error) {
      console.error(width, await page.evaluate(()=>document.body.innerText.slice(0,500)));
      if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/failed'+width+'.jpg'});
      throw error;
    }
    await context.close();
  }
} finally {await browser.close();}
