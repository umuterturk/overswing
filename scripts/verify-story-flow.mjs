// Run after npm run build. Each phone gets its own storage, cache, and service worker.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {seeded} from '../src/external/engines.js';
import {canFinishGate,levelPreview,stepJourney} from '../src/external/overswingJourney.js';
import {DAWN,PROLOGUE,storyChapter,victoryLine} from '../src/premium/story.js';
import {strategyCommand} from './strategies.mjs';

const phones = [[320,568],[390,844],[430,932]];
const milestones = [1,6,12,18,24,30];
const keys = ['journey','journey-profile'].map(name=>'card-game-lab.overswing.'+name+'.v1');
const story = level => '.storyInterlude[data-story="'+level+'"]';

// Leave Gate 3 banked so a real tap in the browser finishes the chapter.
function pendingVictory() {
  const seed=200, rng=seeded(seed);
  const fixture=levelPreview('?level=6',seed);
  let {run}=fixture;
  for(let i=0;i<360;i++) {
    if (canFinishGate(run) && run.encounterIndex===2) return [run,fixture.progress];
    run=stepJourney(run,canFinishGate(run)?{type:'FINISH_GATE'}:strategyCommand(run,'adaptive',rng,false));
  }
  throw new Error('Could not reach the last gate of chapter I');
}

// Observe playback after the trusted tap without synthesizing audio or
// manipulating the clock. A successful fetch alone doesn't prove decoding.
async function checkOpeningAudio(page,tap) {
  const playback=await page.evaluateHandle(()=>{
    const active=new Map();
    const proto=AudioBufferSourceNode.prototype;
    const {start,stop}=proto;
    proto.start=function(when,offset,length) {
      start.apply(this,arguments);
      active.set(this,{duration:this.buffer?.duration,offset,length,loop:this.loop});
    };
    // A tap both unlocks audio and restarts the scene. Ignore replaced voices.
    proto.stop=function() {
      stop.apply(this,arguments);
      active.delete(this);
    };
    return ()=>[...active.values()];
  });
  await tap('.storySound');
  await page.waitForFunction(sources=>sources().filter(s=>s.loop).length>=4 &&
    sources().some(s=>Math.abs(s.duration-34)<.2),{},playback);
  const sources=await playback.evaluate(active=>active());
  assert.deepEqual(sources.filter(s=>s.loop).map(s=>Math.round(s.duration)).sort((a,b)=>a-b),[60,60,60,120]);
  const cues=sources.filter(s=>Math.abs(s.duration-34)<.2);
  assert.equal(cues.length,1,'the opening cue should fire once');
  assert.ok(Math.abs(cues[0].offset+cues[0].length-5)<.2,'the cue must end before Chapter I audio');
  await playback.dispose();
}

// Check the actual lines and touch targets after font loading and responsive fit.
// A correctly sized box alone does not guarantee that text or taps get through.
async function inspectScene(scene) {
  await document.fonts.ready;
  const art=[...scene.querySelectorAll('.storyStage img')];
  if(!art.length) return ['missing painting'];
  await Promise.all(art.map(img=>img.decode()));
  if(art.some(img=>!img.complete||!img.naturalWidth)) return ['painting not ready'];
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const errors=[];
  const bounds=scene.getBoundingClientRect();
  const inside=r=>r.width>0 && r.height>0 && r.left>=Math.max(0,bounds.left)-1 &&
    r.top>=Math.max(0,bounds.top)-1 && r.right<=Math.min(innerWidth,bounds.right)+1 &&
    r.bottom<=Math.min(innerHeight,bounds.bottom)+1;
  const lines=scene.querySelector('.storyLines');
  if (!lines?.textContent.trim()) return ['missing story'];
  const buttons=[...scene.querySelectorAll('button')];
  for (const button of buttons) {
    const r=button.getBoundingClientRect();
    const name=button.className;
    if (!inside(r)) errors.push('clipped '+name);
    if (Math.min(r.width,r.height)<36) errors.push('small '+name);
    if (!button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))
      errors.push('covered '+name);
  }
  const text=document.createTreeWalker(lines,NodeFilter.SHOW_TEXT);
  for(let node=text.nextNode();node;node=text.nextNode()) {
    if (!node.textContent.trim()) continue;
    const range=document.createRange();
    range.selectNodeContents(node);
    const rect=range.getBoundingClientRect();
    if (!inside(rect)) errors.push('clipped '+node.textContent);
    for(const button of buttons) {
      const b=button.getBoundingClientRect();
      if (b.left<rect.right && b.right>rect.left && b.top<rect.bottom && b.bottom>rect.top)
        errors.push('overlap '+button.className);
    }
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for(const a of scene.getAnimations({subtree:true})) {
      if(a.playState==='running' && a.effect.getTiming().iterations===Infinity)
        errors.push('continuous animation '+a.animationName);
    }
  }
  return errors;
}

async function check(browser,base,width,height) {
  const context=await browser.createBrowserContext();
  const page=await context.newPage();
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const visible=s=>page.waitForSelector(s,{visible:true});
  const motion=value=>page.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
  const saved=()=>page.evaluate(keys=>keys.map(key=>JSON.parse(localStorage.getItem(key))),keys);
  const capture=async label=>{
    if(process.env.SHOTS) await page.screenshot({path:process.env.SHOTS+'/story-'+width+'-'+label+'.png'});
  };
  const tap=async selector=>{
    await page.waitForFunction(s=>{
      const b=document.querySelector(s);
      if(!b||b.disabled)return false;
      const r=b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },{},selector);
    await page.tap(selector);
  };
  async function scene(level) {
    await visible(story(level));
    await visible(story(level)+' .storyNext');
    const content=level==='dawn'?DAWN:level===1?PROLOGUE:storyChapter(level);
    const text=await page.$eval(story(level)+' .storyLines',el=>el.textContent);
    for(const line of content.paragraphs) assert.ok(text.includes(line),'missing '+line);
    const issues=await page.$eval(story(level),inspectScene);
    assert.deepEqual(issues,[],width+' story '+level+': '+issues.join(', '));
    await capture(level);
  }
  async function reward(n) {
    await page.goto(base+'?showcase='+n+'&result=won');
    await visible('.victoryBeat');
    assert.equal(await page.$eval('.victoryBeat',el=>el.textContent),victoryLine(n));
  }
  try {
    await page.setViewport({width,height,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await motion('reduce');
    await page.goto(base+'?showcase=2');
    await page.waitForFunction(()=>navigator.serviceWorker?.controller);
    const fixture=pendingVictory();
    await page.evaluate((keys,pair)=>keys.forEach((k,i)=>localStorage.setItem(k,JSON.stringify(pair[i]))),keys,fixture);

    // Ordinary victories retain their short line, even at every-fifth-level bosses.
    // Split the 24 ordinary levels across phones. Leave one on each beyond the timer.
    for(let n=2;n<30;n++) {
      if(milestones.includes(n) || phones[n%phones.length][0]!==width) continue;
      await reward(n);
      if([5,10,15].includes(n)) await new Promise(resolve=>setTimeout(resolve,2200));
      assert.equal(await page.$('.storyInterlude,.toChapter'),null);
    }
    for(const n of milestones) {
      await reward(n);
      await visible('.toChapter');
      if(width===430) await tap(n===1?'.prizeLinks .toMap:last-child':'.toChapter');
      if(width===320&&n===6) {
        await tap('.runDetails');
        await visible('.runSheet[open]');
        await new Promise(resolve=>setTimeout(resolve,2200));
        assert.equal(await page.$('.storyInterlude'),null,'summary was interrupted');
        await page.$eval('.runSheet button',b=>b.scrollIntoView({block:'center'}));
        await tap('.runSheet button');
      }
      // On the other phones the story must open without tapping Next.
      await scene(n);
      await visible('.storySkip');
      if(n===30 && width!==320) {
        await tap('.storyNext');
        await scene('dawn');
        await tap('.storyNext');
      } else {
        // Reduced-motion unlocks may finish on the next frame. Listen before tapping.
        const unlock={1:'warden',12:'daily',18:'endless',24:'crown'}[n];
        await Promise.all([
          unlock&&page.waitForSelector('[data-cinema="'+unlock+'"]'),
          tap('.storySkip'),
        ]);
      }
      await page.waitForSelector('.storyInterlude',{hidden:true});
      if(n===30) await visible('.trail.mastered');
    }
    if(width===320) {
      await tap('.trailBook');
      await tap('.chapterMemory');
      await tap('.storyPrologue');
      await scene(1);
      await tap('.storyNext');
      await tap('.chapterJournal .storyNext');
      await scene(6);
      await tap('.storyNext');
      await visible('.chapterBook[open] .chapterPick');
    }
    assert.deepEqual(await saved(),fixture,'showcase replaced the active save');

    // Direct links must also work offline and never forward a debug reset.
    await page.setOfflineMode(true);
    if(width===390) {
      await motion('no-preference');
      await page.goto(base+'?story=1');
      await visible(story(1));
      await checkOpeningAudio(page,tap);
      // Follow real time through the strike and pipe ignition. Never seek the timeline.
      await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.lastWindow')).opacity)>.1);
      await capture('bakery');
      await page.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.lastWindow')).opacity)===0);
      await page.waitForFunction(()=>document.querySelector('.coalTravel').getAnimations()
        .some(animation=>animation.playState==='finished'));
      await capture('fire');
      await motion('reduce');
    }
    for(const n of milestones) {
      await page.goto(base+'?story='+n+'&level=29');
      await scene(n);
      await visible('.storySound');
      if(n===1) await tap('.storySound');
      if(n===30) {
        await tap('.storyNext');
        await scene('dawn');
      }
      assert.deepEqual(await saved(),fixture,'preview changed the save');
    }
    if(width===390) await motion('no-preference');
    await tap('.storyNext');
    await visible('.gateChoice[open]');
    assert.equal((await saved())[0].runId,fixture[0].runId);
    assert.equal(new URL(page.url()).searchParams.has('level'),false);
    await page.setOfflineMode(false);

    // Finish the saved run. Reload in the middle of the scene and verify both
    // automatic resumption and exactly-once accounting, with real motion at 390.
    await page.waitForFunction(()=>document.querySelector('.gateChoice[open]')?.getAnimations()
      .every(animation=>animation.playState==='finished'));
    await tap('.claimGate');
    await visible('.victoryBeat');
    await visible(story(6));
    const [won,profile]=await saved();
    assert.equal(won.phase,'won');
    assert.equal(profile.pendingStoryRun,won.runId);
    assert.equal(profile.wins,fixture[1].wins+1);
    await page.reload();
    await visible(story(6));
    const [,resumed]=await saved();
    assert.equal(resumed.lifetimeGold,profile.lifetimeGold);
    assert.equal(resumed.wins,profile.wins);
    assert.deepEqual(resumed.creditedTreasuryEventIds,profile.creditedTreasuryEventIds);
    await tap('.storyNext');
    await page.waitForFunction(keys=>JSON.parse(localStorage.getItem(keys[0]))?.levelNumber===7,{},keys);
    assert.ok(!(await saved())[1].pendingStoryRun,'story remained pending on the next level');
    if(width===320) {
      // Reopening a dismissed result must never put the interlude back in the queue.
      await page.evaluate((key,won)=>localStorage.setItem(key,JSON.stringify(won)),keys[0],won);
      await page.reload();
      await visible('.victoryBeat');
      await new Promise(resolve=>setTimeout(resolve,2200));
      assert.equal(await page.$('.storyInterlude,.toChapter'),null,'repeat clear queued a story');
    }
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' story flow OK: campaign, skips, dawn, offline previews, save restoration');
  } catch(error) {
    console.error(width,page.url(),errors,await page.evaluate(()=>document.body.innerText.slice(0,400)));
    await capture('failure');
    throw error;
  } finally {await context.close();}
}

if(process.env.SHOTS) await mkdir(process.env.SHOTS,{recursive:true});
const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await puppeteer.launch({
    executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[],
  });
  for(const [width,height] of phones) await check(browser,server.resolvedUrls.local[0],width,height);
} finally {await browser?.close();await server.close();}
