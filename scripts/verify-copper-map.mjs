// npm run build && CHROME_PATH=/path/to/chromium node scripts/verify-copper-map.mjs
// A fresh, local browser context per viewport. All fixtures use temporary showcase saves.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {available} from '../src/studio/catalog.js';
import {storyChapter} from '../src/premium/story.js';
import {opponentForLevel} from '../src/external/overswingEnemies.js';

const current = '.trailProgress button[aria-current="step"]';
const play = '.trailActions .trailPlay';
const pause = '.exitLevel[open] button:nth-of-type(2)';
const saves = ['journey', 'journey-profile'].map(k => 'card-game-lab.overswing.' + k + '.v1');
const sizes = [[320,568],[390,844],[430,932]];
const label = text => text.replace(/›\s*$/, '').replace(/\s+/g,' ').trim();

// Count bright copper on the rendered path, independent of the DOM's level labels.
// Opaque samples exclude both the soft halo and transparent parts of the canvas.
function heatedPixels(canvas) {
  const {width,height} = canvas;
  const {data} = canvas.getContext('2d').getImageData(0,0,width,height);
  let hot = 0;
  for (let i=0;i<data.length;i+=4)
    if (data[i+3]>220 && data[i]>198 && data[i]>data[i+2]*2) hot++;
  return hot;
}

// Check hit testing as well as bounding boxes. An invisible overlay can intercept a
// tap even when the controls look correct in a screenshot.
function inspectMap() {
  const all = s => [...document.querySelectorAll(s)];
  const issue = [];
  const buttons = all('.trailProgress button');
  for (const el of all('.trailBook:enabled,.trailHead .os-audio-settings-trigger,.trailActions button,.trailTools button,.trailProgress button[aria-current]')) {
    const r = el.getBoundingClientRect();
    const name = el.getAttribute('aria-label') || el.textContent;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1)
      issue.push('clipped: '+name+' '+JSON.stringify(r));
    if (Math.min(r.width,r.height) < 36) issue.push('small: '+name);
    if (!el.disabled && !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      issue.push('covered: '+name);
  }
  const face = document.querySelector('.ocm-opponent-art').getBoundingClientRect();
  if (face.y < document.querySelector('.trailBook').getBoundingClientRect().bottom-1 ||
      face.bottom > document.querySelector('.rivalName').getBoundingClientRect().top)
    issue.push('portrait covered by header or action panel');
  if(all('.routeGates,.rivalName p').length)issue.push('unexpected briefing');
  const plaque=document.querySelector('button[aria-current] .rivalName').getBoundingClientRect();
  if(plaque.left<0 || plaque.right>innerWidth || plaque.bottom>Math.min(...all('.trailTools,.trailActions').map(el=>el.getBoundingClientRect().top)))
    issue.push('nameplate clipped or covered');
  const art=document.querySelector('.worldArt');
  if(!art.naturalWidth)issue.push('painting did not load');
  // Font ascenders can extend above the line box. Compare the painted text
  // to the surrounding panel, rather than requiring padded heading elements.
  for (const el of all('.rivalName,.trailActions button,.trailTools button')) {
    const text = document.createRange();
    text.selectNodeContents(el);
    const ink = text.getBoundingClientRect();
    const r = (el.closest('.rivalName') || el).getBoundingClientRect();
    if (ink.left<r.left-1 || ink.right>r.right+1 || ink.top<r.top-1 || ink.bottom>r.bottom+1)
      issue.push('overflows: '+el.textContent);
  }
  const action=document.querySelector('.trailActions .trailPlay').getBoundingClientRect();
  for(const other of all('.endPaused,.trailTools button')){
    const r=other.getBoundingClientRect();
    if(r.left<action.right-1 && r.right>action.left+1 && r.top<action.bottom-1 && r.bottom>action.top+1)
      issue.push('campaign action overlaps '+other.textContent);
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (const a of document.querySelector('.trailLevels').getAnimations({subtree:true}))
      if (a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        issue.push('continuous animation with reduced motion: '+a.animationName);
  }
  return {
    issue,
    stations:buttons.map(b => [Number(b.getAttribute('aria-label')?.match(/\d+/)?.[0]),b.disabled,b.getAttribute('aria-current')==='step']),
    title:document.querySelector('.trailBook').textContent.toUpperCase(),
    opponent:document.querySelector('.rivalName').textContent.toUpperCase(),
    play:document.querySelector('.trailActions .trailPlay').textContent,
    book:!document.querySelector('.trailBook').disabled,
    tabs:all('.trailTools [data-tab]').map(b=>b.dataset.tab),
  };
}

async function check(browser,base,width,height) {
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  const errors = [];
  p.setDefaultTimeout(10000);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{ if(r.status()>=400) errors.push(r.status()+' '+r.url()); });
  const show = (level,extra='') => p.goto(base+'?showcase='+level+extra);
  const motion = value => p.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
  const visible = selector => p.waitForSelector(selector,{visible:true});
  const readLabel = async selector => label(await p.$eval(selector,b=>b.textContent));
  const tap = async selector => {
    await p.waitForFunction(s=>{
      const b=document.querySelector(s);
      if (!b||b.disabled) return false;
      const r=b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    },{},selector);
    await p.tap(selector);
  };
  const capture = async label=>{
    if (process.env.SHOTS) await p.screenshot({path:process.env.SHOTS+'/map-'+width+'-'+label+'.png'});
  };
  async function checkTrials(level) {
    const tab='.trailTools [data-tab="daily"]';
    assert.equal(await readLabel(tab),'TRIALS');
    await tap(tab);
    await visible('.hall.trials .hallTitle h1');
    assert.equal(await readLabel('.hallTitle h1'),'TRIALS');
    assert.equal(await readLabel('.crownTrial b'),'THREE CROWNS');
    const modes=await p.$$eval('.hallTrials button b',items=>items.map(el=>el.textContent));
    assert.deepEqual(modes.map(label),level<19?['DAILY TRIAL']:['DAILY TRIAL','ENDLESS']);
    await tap('.hallTitle button');
    await visible(play);
    assert.equal(await readLabel(play),'CONTINUE CAMPAIGN LEVEL '+level);
  }
  // Swipe the actual map, keeping the selected level and pinned action intact.
  async function swipe() {
    const {x,y,dy,offset,range}=await p.$eval('.routeViewport',el=>{
      const r=el.getBoundingClientRect();
      const range=el.scrollHeight-el.clientHeight;
      const dir=el.scrollTop>range/2 ? 1 : -1;
      return {x:r.left+r.width*.52,y:r.top+r.height*(dir===1 ? .32 : .68),
        dy:r.height*dir*.36,offset:el.scrollTop,range};
    });
    assert.ok(range>12,'the chapter should scroll');
    await p.touchscreen.touchStart(x,y);
    for(let i=1;i<=8;i++) await p.touchscreen.touchMove(x,y+dy*i/8);
    await p.touchscreen.touchEnd();
    await p.waitForFunction(from=>Math.abs(document.querySelector('.routeViewport').scrollTop-from)>8,{},offset);
    assert.equal(await readLabel(play),'CONTINUE CAMPAIGN LEVEL 3');
  }
  const heat = () => p.$eval('canvas.copperPipe',heatedPixels);
  const temperature = new Map();
  async function inspect(level,frontier=level) {
    const chapter = storyChapter(level), rival = opponentForLevel(level);
    await visible(current);
    await p.waitForFunction((selector,path)=>{
      const img = document.querySelector(selector+' .oe-sprite.lit img');
      return img?.src.endsWith(path) && img.complete && img.naturalWidth>0;
    },{},current,rival.art);
    await p.evaluate(async()=>{
      await document.fonts.ready;
      await document.querySelector('.worldArt').decode();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const map = await p.evaluate(inspectMap);
    assert.deepEqual(map.issue,[],width+' level '+level+': '+map.issue.join(', '));
    assert.equal(map.book,frontier>=7);
    assert.ok(map.title.includes(chapter.title.toUpperCase()),map.title);
    assert.ok(map.opponent.includes(rival.name),map.opponent);
    assert.equal(label(map.play),(level<frontier?'REPLAY':'CONTINUE CAMPAIGN')+' LEVEL '+level);
    assert.deepEqual(map.stations,Array.from({length:6},(_,i)=>{
      const n=chapter.first+i;
      return [n,n>frontier,n===level];
    }));
    assert.deepEqual(map.tabs,['heroes','daily','codex','market'].filter(id=>available(frontier)[id]));
    const hot = await heat();
    assert.ok(hot>0,'missing active pipe');
    if (frontier===level && level!==chapter.first && temperature.has(level-1))
      assert.ok(hot>temperature.get(level-1),'no new copper illuminated at Level '+level);
    if (frontier===level) temperature.set(level,hot);
    await capture(level<frontier?'replay-'+level:level);
  }
  try {
    await p.setViewport({width,height,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await motion('reduce');
    await show(2);
    await p.evaluate(keys=>keys.forEach(key=>localStorage.setItem(key,'original-save')),saves);
    await inspect(2);
    const originalHeat=temperature.get(2);
    // A fresh Level 1 normally opens the tutorial cover. Its map is reached by replay.
    await tap('.trailProgress button:first-of-type');
    await visible('.bossCard[open][data-level="1"]');
    assert.equal(await readLabel('.bossPlay'),'REPLAY LEVEL 1');
    await tap('.bossClose');
    await inspect(2);
    assert.equal(await heat(),originalHeat,'browsing a replay should not erase progress');
    await p.waitForFunction(()=>navigator.serviceWorker?.controller!=null);
    for(let n=3;n<=30;n++) {
      await show(n);
      await inspect(n);
      if (n===3) await swipe();
      if (n===13||n===19) await checkTrials(n);
    }
    await tap('.trailBook');
    await tap('.chapterPick');
    await inspect(6,30);
    await show(7);
    await tap('.trailBook');
    await visible('.chapterBook[open]');
    assert.equal((await p.$$('.chapterCard.sealed')).length,3);
    assert.equal((await p.$$('.chapterPick:enabled')).length,2);
    assert.equal((await p.$$('.chapterMemory')).length,1);
    await tap('.chapterTitle button');
    await tap(play);
    await tap('[data-cinema="J"] .cineButtons button');
    await visible('.oe-stage[data-level="7"]');
    await tap('.oe-intro-back');
    await tap(pause);
    await visible(play);
    assert.equal(await readLabel(play),'RESUME CAMPAIGN LEVEL 7');
    assert.equal((await p.$$('.trailProgress button:enabled:not([aria-current]),.trailBook:enabled')).length,0);
    await tap(current+' .ocm-opponent-art');
    assert.equal(await readLabel('.bossPlay'),'RESUME CAMPAIGN LEVEL 7');
    await tap('.bossClose');
    await tap(play);
    await visible('.oe-stage[data-level="7"]');

    await show(15,'&gate=3');
    await tap('button[aria-label="Exit level"]');
    await tap(pause);
    await visible(play);
    await tap(play);
    await visible('.board.gate3');

    await p.setOfflineMode(true);
    await show(3);
    await inspect(3);
    await p.setOfflineMode(false);
    await show(30,'&result=won');
    await tap('.toChapter');
    await tap('.storyNext');
    await visible('.daybreak');
    await capture('sunrise');
    await tap('.storyNext');
    assert.equal(await p.$('[data-cinema="dawn"]'),null,'homecoming must play only once');
    await visible('.trail.mastered');
    assert.equal(await readLabel(play),'REPLAY LEVEL 30');
    await tap('.trailBook');
    await tap('.chapterPick');
    await inspect(6,30);
    assert.match(await p.$eval('.worldArt',img=>img.src),/assets\/6-/);
    await capture('dawn');

    for (const preference of ['reduce','no-preference']) {
      await motion(preference);
      await show(3,'&result=won');
      await tap('.toMap');
      const target = temperature.get(4);
      if (preference==='reduce') {
        await visible(current);
        assert.equal(await p.$('.homecoming'),null,'reduced motion should skip the camera');
        assert.equal(await heat(),target,'reduced motion must land immediately');
      }
      else {
        // The transition starts on the previous station. The new opponent is
        // hidden until the fire reaches it, so observe the pipe independently.
        await visible('.homecoming');
        assert.equal(await heat(),temperature.get(3),'pipe advanced before the stamp');
        await visible('.trailProgress.arriving');
        await p.waitForSelector('.homecoming',{hidden:true});
        assert.equal(await heat(),target,'victory did not settle at the new station');
      }
      await inspect(4);
    }
    assert.deepEqual(await p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),saves),saves.map(()=>'original-save'));
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' touch emulation OK: 30 selections, locks, chapter book, pause/resume, offline, dawn, progression and save isolation');
  } catch(error) {
    console.error(width,p.url(),errors,await p.evaluate(()=>document.body.innerText.slice(0,300)));
    await capture('failure');
    throw error;
  } finally { await ctx.close(); }
}

if (process.env.SHOTS) await mkdir(process.env.SHOTS,{recursive:true});
// Use the GitHub Pages path to catch root-relative artwork references on the built release.
const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
  });
  for (const [w,h] of sizes) await check(browser,server.resolvedUrls.local[0],w,h);
} finally {await browser?.close();await server.close();}
