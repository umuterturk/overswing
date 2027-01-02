import {simulate} from '../src/studio/simulator.js';
import {studioTouch} from './studio-touch.mjs';
// Smoke test the built PWA using real browser touch events and local saves.
// Run npm run build first, then CHROME_PATH=/path/to/chrome node scripts/verify-mobile.mjs.
import puppeteer from 'puppeteer-core';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {journeyRetryPrice,levelPreview,stepJourney,startChallenge,canFinishGate} from '../src/external/overswingJourney.js';
import {strategyCommand} from './strategies.mjs';
import {seeded} from '../src/external/engines.js';

const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.webp':'image/webp',
  '.m4a':'audio/mp4','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const root=resolve('dist');
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const file=resolve(root,path==='/'?'index.html':'.'+path);
  try{
    if(!file.startsWith(root+'/'))throw Error();
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});
    res.end(bytes);
  }catch{res.writeHead(404);res.end();}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/';
const RUN='card-game-lab.overswing.journey.v1',PROFILE='card-game-lab.overswing.journey-profile.v1';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

function fixture(mode,goal){
  for(let seed=goal==='won'?200:20;seed<320;seed++){
    const rng=seeded(seed);
    let r=mode==='campaign'?levelPreview('?level=30',seed).run:startChallenge(mode,'reaper',seed);
    for(let i=0;i<360;i++){
      if(r.phase===goal&&(mode!=='endless'||r.wave===2))return r;
      if(r.phase==='won'&&mode==='endless')r=stepJourney(r,{type:'CONTINUE_ENDLESS'});
      else if(r.phase==='choosing_relic')r=stepJourney(r,r.offeredRelicIds.length?
        {type:'BUY_RELIC',relicId:r.offeredRelicIds[0]}:{type:'SKIP_RELIC'});
      else if(r.phase==='playing')r=stepJourney(r,canFinishGate(r)?{type:'FINISH_GATE'}:
        strategyCommand(r,goal==='won'?'adaptive':'random',rng,false));
      else break;
    }
  }
  throw Error('Could not construct '+mode+' '+goal);
}
async function check(browser,width,height){
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  page.setDefaultTimeout(6500);
  const visible=sel=>page.waitForSelector(sel,{visible:true});
  const save=key=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const capture=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'/'+name+width+'.jpg'});
  };
  const tap=async sel=>{
    await visible(sel);
    await page.waitForFunction(s=>{
      const el=document.querySelector(s),r=el.getBoundingClientRect();
      return !el.disabled&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },{},sel);
    await page.tap(sel);await sleep(140);
  };
  const summary=async()=>{
    await tap('.runDetails');
    await visible('.runSheet[open]');
    assert.equal(await page.$eval('.runSheet',el=>el.scrollTop),0);
    await page.$eval('.runSheet button',el=>el.scrollIntoView({block:'center'}));
    await tap('.runSheet button');
    assert.equal(await page.$('.runSheet[open]'),null);
  };
  const load=async run=>{
    await page.evaluate((key,value)=>localStorage.setItem(key,JSON.stringify(value)),RUN,run);
    await page.goto(base);
    await sleep(550);
  };
  try{
    await page.goto(base+'?level=1');
    await tap('.cover .play');
    const handCard=id=>'.gate1 .holding .fan [data-hand-card="'+id+'"]:enabled';
    const order=[25,31,2,11];
    for(const [i,id] of order.entries()){
      await tap(handCard(id));
      if(i===0||i===2){
        // Each two-second direction cue dismisses itself. Wait for the
        // remaining card without tapping the cue or consuming a move.
        await visible(handCard(order[i+1]));
        const deal=(await save(RUN)).encounter.engineState.deal;
        assert.equal(deal.plays,i+1);
        assert.equal(deal.S,i===0?-6:-5);
      }
    }
    await visible(handCard(3));
    // The live opening lets the player choose either four.
    await visible(handCard(23));
    assert.equal((await save(RUN)).encounter.effectiveTarget,22);
    await tap(handCard(3));
    await tap('.gate1[data-lesson=swing] .lessonPause[open] button[aria-disabled=false]');
    await visible(handCard(23));
    assert.equal(await page.$('.gate1 .bank'),null);
    const firstCross=(await save(RUN)).encounter.engineState.deal;
    assert.deepEqual([firstCross.plays,firstCross.S,firstCross.W+1,firstCross.hand],[5,1,2,[23]]);
    await tap(handCard(23));
    await visible('.gate1 .bank:enabled');
    assert.equal(await page.$('.lessonPause[open]'),null);
    const secondCross=(await save(RUN)).encounter.engineState.deal;
    assert.deepEqual([secondCross.plays,secondCross.S,secondCross.W+1],[6,-3,3]);
    await tap('.gate1 .bank:enabled');
    await visible('.result');
    await capture('gate');
    await tap('.result button.metal');
    await visible('.gate2');
    await page.goto(base+'?level=30');
    await visible('.hallNav');
    await page.waitForFunction(()=>!!navigator.serviceWorker?.controller);
    await tap('.hallNav button:first-child');
    await tap('.hallCompany button:nth-child(2)');
    await tap('.heroes .hallAction');
    await tap('.riteBuy'); await tap('.rite[data-claimed] .riteBuy');
    await tap('.heroes .hallAction');
    await tap('.hallNav button:nth-child(3)');
    await tap('.hallTabs button:last-child');
    await capture('styles');
    await tap('.finishGrid button[data-swatch=frost]');
    await tap('.finishAsk .hallBack');
    const before=await save(PROFILE);
    await tap('.finishGrid button[data-swatch=frost]');
    await tap('.finishAsk .hallAction');
    await tap('.hallTitle button');
    const profile=await save(PROFILE);
    assert.equal(profile.lifetimeGold,before.lifetimeGold-12000);
    assert.equal(profile.finishId,'frost');
    assert.equal(profile.heroId,'oracle');
    await tap('.hallNav button:nth-child(2)');
    await tap('.hallTrials button:first-child');
    await tap('.oe-intro-continue');
    await tap('.draft-pick');
    await tap('.os8-flip');
    const run=await save(RUN);
    assert.equal(run.encounter.engineState.deal.flips,1);
    assert.equal(run.mode,'daily');assert.equal(run.relicIds.length,1);
    assert.equal(run.heroId,'warden');
    await tap('.loadout-details');
    await tap('.loadout-head button');
    await tap('button[aria-label="Exit level"]');
    await tap('.exitLevel button:nth-of-type(2)');
    await tap('.trailPlay');
    await page.setOfflineMode(true);
    await page.reload();
    await visible('.board');
    assert.deepEqual(await save(RUN),run);
    await page.setOfflineMode(false);
    for(const [level,icons] of [[3,['codex']],[6,['codex']],[30,['heroes','trials','codex','market']]]){
      await page.goto(base+'?showcase='+level);
      await visible('.hallNav');
      assert.deepEqual(await page.$$eval('.hallNav .insignia',nodes=>nodes.map(el=>{
        const rect=el.getBoundingClientRect();
        return Math.abs(rect.width-rect.height)<1&&rect.width>24?el.dataset.symbol:'distorted';
      })),icons);
      await visible('.trailProgress button[aria-current="step"] .ocm-opponent-art .oe-sprite.lit');
      await capture('map'+level+'-');
    }
    await tap('.trailHead .os-audio-settings-trigger');
    await capture('audio');
    await tap('.os-audio-close');
    await tap('.trailBook');
    await tap('.chapterTitle button');
    await tap('[data-tab=market]');
    await capture('market');
    await tap('.stall.equipped button');
    await tap('.stall:not(.equipped) .royalFace ~ button');
    await page.$eval('.stall:last-child button',b=>b.scrollIntoView({block:'center'}));
    await tap('.stall:last-child button');
    await page.waitForFunction(()=>!document.querySelector('.marketHead button').disabled);
    await tap('.marketHead button');
    await tap('[data-tab=codex]');
    await tap('.hallShelf button:not(:disabled)');
    await tap('.relicPage button');
    await tap('.hallTitle button');
    await tap('.trailPlay');
    await tap('.oe-intro-continue');
    await tap('.draft-pick');
    await visible('.board');
    assert.deepEqual(await save(RUN),run);
    assert.equal((await save(PROFILE)).lifetimeGold,profile.lifetimeGold);
    await page.goto(base+'?story=30');
    await tap('.storyNext');
    await visible('.daybreak');
    await tap('.storyNext');
    await visible('.board');
    assert.deepEqual(await save(RUN),run);
    for(const level of [5,6]){
      await page.goto(base+'?showcase='+level+'&result=won');
      await visible(level===5?'[data-victory=level]':'[data-victory=chapter]');
      await capture('prize'+level+'-');
      await summary();
    }
    await page.goto(base+'?showcase=30&result=retry');
    await visible('.retry');
    await capture('closeLoss');
    await tap('.retry .hallBack');
    await summary();
    assert.deepEqual(await save(RUN),run);
    assert.equal((await save(PROFILE)).lifetimeGold,profile.lifetimeGold);
    const failed=fixture('campaign','retry_offer');
    await load(failed);
    await tap('.retry .hallAction');
    if(journeyRetryPrice(failed)>0)await visible('.outcomeArt[data-ignite]');
    await sleep(620);
    await capture('reignite');
    await visible('.board');
    const replay=await save(RUN);
    assert.equal(replay.retryCount,failed.retryCount+1);
    assert.equal(replay.goldSpent,failed.goldSpent+journeyRetryPrice(failed));
    assert.deepEqual(replay.relicIds,failed.relicIds);
    await load(failed);
    await capture('retry');
    await tap('.ashes .hallBack');
    await capture('recap');
    await tap('.ashes .hallAction');
    await visible('.oe-intro');
    await load(fixture('endless','won'));
    await capture('endless');
    await summary();
    await tap('.hallLoadout button');
    await tap('.trialResult .hallAction');
    await tap('.oe-intro-continue');
    await tap('.draft-pick');
    const wave=await save(RUN);
    assert.equal(wave.wave,3);assert.equal(wave.relicIds.length,6);
    // Exercise the sunrise in real time on one phone, plus reduced motion on the others.
    if(width===390)await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
    await load(fixture('campaign','won'));
    // The first victory opens the finale automatically after the gold count.
    await page.waitForSelector('[data-story="30"]',{visible:true,timeout:12000});
    await tap('.storyNext');
    await visible('.daybreak');
    const morning='.daybreak .bakeryArt';
    await page.$eval(morning+' img',img=>img.decode());
    if(width===390){
      await page.waitForFunction(s=>Number(getComputedStyle(document.querySelector(s)).opacity)>.95,{},morning);
    }else assert.equal(await page.$eval(morning,img=>getComputedStyle(img).opacity),'1');
    await capture('dawn');
    await tap('.storyNext');
    assert.equal(await page.$('[data-cinema=dawn]'),null);
    await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
    await visible('.hallNav');
    assert.ok((await save(PROFILE)).clearedChapterIds.includes('the_last_flame'));
    await studioTouch(page,base,width);
    await page.goto(base+'?level=10');
    await visible('.trailPlay');
    await load(simulate({level:10},'won').run);
    await tap('[data-cinema=oracle] .riteBuy');
    await tap('.rite[data-claimed] .riteBuy');
    await visible('.trail:not([inert]) .trailPlay');
    assert.match(await page.$eval('.trailPlay',b=>b.textContent),/CONTINUE CAMPAIGN\s*LEVEL 11/);
    assert.equal(await save(RUN),null,'recruiting Oracle should leave the player on the map');
    await summary();
    await tap('.trailPlay');
    await visible('.oe-intro');
    assert.equal((await save(RUN)).heroId,'oracle');
    assert.equal((await save(PROFILE)).heroId,'oracle');
    assert.ok((await save(PROFILE)).seenScenes.includes('oracle'));
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' OK: hero, daily, draft, flip, build sheet, pause, offline, navigation icons, audio, chapters, market, codex, previews, loss, endless swap, ending');
  }catch(error){
    console.error(width,errors,(await page.evaluate(()=>document.body.innerText)).slice(0,350));
    await capture('error');throw error;
  }finally{await page.close();}
}
let browser;
try{
  browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]});
  for(const [w,h] of [[320,568],[390,844],[430,932]])await check(browser,w,h);
}finally{await browser?.close();server.close();}
