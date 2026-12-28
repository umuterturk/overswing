// Build first. The preview server and each phone's storage are disposable.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {heroCost} from '../src/external/campaignBalance.js';
import {opponentForLevel} from '../src/external/overswingEnemies.js';
import {startChallenge,stepJourney} from '../src/external/overswingJourney.js';
import {bossStory} from '../src/premium/bossStories.js';
import {CHAPTERS,storyChapter} from '../src/premium/story.js';
import {simulate} from '../src/studio/simulator.js';

const keys=['journey','journey-profile'].map(id=>'card-game-lab.overswing.'+id+'.v1');
const current='.trailProgress button[aria-current="step"]';
const avatar=current+' .ocm-opponent-art';
const marker=n=>'.trailProgress button:nth-of-type('+(n-storyChapter(n).first+1)+')';
const card='dialog.bossCard[open]';
const play='.trailActions .trailPlay';
const label=text=>text.replace(/›\s*$/,'').replace(/\s+/g,' ').trim();

function inspectAction(button) {
  const range=document.createRange();
  range.selectNodeContents(button);
  const ink=range.getBoundingClientRect(), r=button.getBoundingClientRect();
  if(ink.left<r.left-1||ink.right>r.right+1||ink.top<r.top-1||ink.bottom>r.bottom+1)
    throw Error('Clipped button copy: '+button.textContent);
  const exit=button.parentElement.querySelector('.endPaused')?.getBoundingClientRect();
  if(exit&&r.right>exit.left+1)throw Error('Resume overlaps Exit');
  return button.textContent;
}

async function inspect(dialog) {
  const image=dialog.querySelector('.bossPortrait .oe-paint');
  await Promise.all([image.decode(),document.fonts.ready]);
  const motions=dialog.getAnimations({subtree:true});
  const playing=motions.filter(a=>a.effect.getTiming().iterations===Infinity);
  await Promise.allSettled(motions.filter(a=>!playing.includes(a)).map(a=>a.finished));
  const errors=[];
  if(!dialog.matches(':modal'))errors.push('not modal');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches && playing.length)
    errors.push('looping motion in reduced mode');
  const d=dialog.getBoundingClientRect();
  if(d.left<0||d.top<0||d.right>innerWidth+1||d.bottom>innerHeight+1)errors.push('card clipped');
  if(dialog.scrollHeight>dialog.clientHeight+1)errors.push('card needs scrolling');
  const text=selector=>dialog.querySelector(selector).textContent.trim();
  const inside=r=>r.width>0&&r.height>0&&r.top>=d.top-1&&r.left>=d.left-1&&
    r.bottom<=d.bottom+1&&r.right<=d.right+1;
  for(const button of dialog.querySelectorAll('button')) {
    const r=button.getBoundingClientRect();
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    if(button.disabled||!inside(r)||!button.contains(hit)||Math.min(r.height,r.width)<36)
      errors.push('unreachable '+button.className);
  }
  const action=dialog.querySelector('.bossPlay').getBoundingClientRect();
  if(action.width<d.width*.65||action.height<44)errors.push('small primary action');
  for(const name of ['.bossName','.bossChapter','.bossLore']) {
    const range=document.createRange();
    range.selectNodeContents(dialog.querySelector(name));
    const ink=range.getBoundingClientRect();
    if(!inside(ink)||ink.bottom>action.top+1)errors.push('clipped text '+name);
  }
  return {errors,src:image.src,width:image.getBoundingClientRect().width,
    boss:text('.bossName').toUpperCase(),chapter:text('.bossChapter').toUpperCase(),
    lore:text('.bossLore')};
}

async function check(browser,base,width,height) {
  const context=await browser.createBrowserContext();
  const p=await context.newPage();
  const errors=[];
  p.setDefaultTimeout(12000);
  p.on('pageerror',error=>errors.push(error.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const motion=value=>p.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
  const visible=s=>p.waitForSelector(s,{visible:true});
  const readAction=async selector=>label(await p.$eval(selector,inspectAction));
  const tap=async s=>{await visible(s);await p.tap(s);};
  const shot=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/boss-'+width+'-'+name+'.png'});
  };
  const save=()=>p.evaluate(keys=>keys.map(k=>JSON.parse(localStorage.getItem(k))),keys);
  async function load({run,progress}) {
    await p.evaluate((keys,values)=>keys.forEach((k,i)=>values[i]?
      localStorage.setItem(k,JSON.stringify(values[i])):localStorage.removeItem(k)),keys,[run,progress]);
    await p.goto(base);
  }
  // Touch the face above the number, not just the smaller level button.
  async function open(n,verb,price='') {
    const node=verb==='REPLAY'?marker(n):avatar;
    await visible(node);
    await p.$eval(node,b=>b.scrollIntoView({block:'center'}));
    await p.tap(node);
    await visible(card+'[data-level="'+n+'"] .bossPortrait .oe-sprite.lit');
    const info=await p.$eval(card,inspect);
    const opponent=opponentForLevel(n);
    assert.deepEqual(info.errors,[],width+' Level '+n+' '+info.errors.join(', '));
    assert.equal(info.boss,opponent.name);
    assert.equal(info.lore,bossStory(n));
    assert.ok(info.chapter.includes(storyChapter(n).title.toUpperCase()),info.chapter);
    assert.ok(info.src.endsWith(opponent.art),info.src);
    const thumb=await p.$eval(avatar,el=>el.getBoundingClientRect().width);
    assert.ok(info.width>thumb*1.25,'portrait should be enlarged');
    const action=await readAction('.bossPlay');
    const expected=verb==='REPLAY'?'REPLAY LEVEL '+n:verb+' CAMPAIGN LEVEL '+n;
    assert.equal(action,price?expected+(verb==='REPLAY'?' ':' · ')+price:expected);
    await shot(n+'-'+verb);
    return action;
  }
  async function dismiss(escape=false) {
    if(escape)await p.keyboard.press('Escape');
    else await tap('.bossClose');
    await p.waitForSelector(card,{hidden:true});
  }
  try {
    await p.setViewport({width,height,deviceScaleFactor:2,isMobile:true,hasTouch:true});
    await motion('reduce');
    await p.goto(base+'?showcase=4');
    await visible(avatar);
    await p.waitForFunction(()=>navigator.serviceWorker?.controller);
    assert.ok(await p.$(marker(5)+':disabled'));
    await tap(marker(5));
    assert.equal(await p.$(card),null);
    await p.setOfflineMode(true);
    for(const chapter of CHAPTERS) {
      await p.goto(base+'?showcase='+chapter.last);
      await visible(avatar);
      const selected=()=>p.$eval(play,b=>b.textContent);
      const before=await selected();
      for(let n=chapter.first;n<=chapter.last;n++) {
        await open(n,n===chapter.last?'CONTINUE':'REPLAY');
        await dismiss(n===chapter.first);
        assert.equal(await selected(),before,'browsing changed the pinned level');
        assert.ok(await p.$(marker(chapter.last)+'[aria-current="step"]'));
      }
    }
    await p.setOfflineMode(false);
    await motion('no-preference');
    for(const [n,gold] of [[29,2400],[30,2400],[30,44]]) {
      const fixture=simulate({level:30,heroId:'oracle',gold},'map');
      fixture.progress.ownedHeroIds=['warden','oracle'];
      await load(fixture);
      await visible(avatar);
      const before=await save();
      const verb=n===29?'REPLAY':'CONTINUE';
      const hero=gold>=heroCost.oracle?'oracle':'warden';
      const price=hero==='oracle'?heroCost.oracle+'G':'WARDEN';
      assert.equal(await readAction(play),'CONTINUE CAMPAIGN LEVEL 30 · '+price);
      await open(n,verb,price);
      await dismiss();
      assert.deepEqual(await save(),before,'reading a story spent gold or changed progress');
      await open(n,verb,price);
      await tap('.bossPlay');
      await p.waitForFunction(([run,profile],level,gold)=>
        JSON.parse(localStorage.getItem(run))?.levelNumber===level&&
        JSON.parse(localStorage.getItem(profile)).lifetimeGold===gold,
      {},keys,n,gold-heroCost[hero]);
      assert.equal((await save())[0].heroId,hero);
    }
    await motion('reduce');
    // Paused campaign cards resume the existing hand. Trials cannot start campaign levels.
    for(const mode of ['campaign','daily','endless']) {
      const paused=simulate({level:15,gate:3},'gate');
      if(mode!=='campaign')paused.run=stepJourney(startChallenge(mode),{type:'SKIP_RELIC'});
      await load(paused);
      await tap('button[aria-label="Exit level"]');
      await tap('.exitLevel[open] button:nth-of-type(2)');
      await visible(avatar);
      const before=await save();
      assert.equal(await p.$('.trailProgress button:not([aria-current]):enabled,.trailBook:enabled'),null);
      if(mode==='campaign') {
        assert.equal(await readAction(play),'RESUME CAMPAIGN LEVEL 15');
        await open(15,'RESUME');
        await tap('.bossPlay');
        await visible('.board.gate3');
      } else {
        assert.equal(await readAction(play),mode==='daily'?'RESUME DAILY TRIAL':'RESUME ENDLESS');
        assert.ok(await p.$(current+':disabled'));
        await tap(play);
        await visible('.board');
      }
      assert.deepEqual((await save())[0],before[0],'resume replaced '+mode+' hand');
    }
    // A shared card opens directly. Even playing the tutorial here must leave the trial intact.
    const trial=await save();
    await p.goto(base+'?showcase=1&boss=1&level=29');
    await visible(card+'[data-level="1"] .bossPlay');
    assert.equal(await readAction('.bossPlay'),'START CAMPAIGN LEVEL 1');
    assert.equal(await readAction(play),'START CAMPAIGN LEVEL 1');
    await tap('.bossPlay');
    await visible('.board.gate1');
    assert.deepEqual(await save(),trial);
    assert.deepEqual(errors,[]);
    console.log(width+'x'+height+' OK: 30 boss cards offline, locks, prices, play, replay, resume, trial isolation');
  } catch(error) {
    console.error(width,p.url(),errors,await p.evaluate(()=>document.body.innerText.slice(0,500)));
    await shot('failed');
    throw error;
  } finally {await context.close();}
}

if(process.env.SHOTS)await mkdir(process.env.SHOTS,{recursive:true});
const server=await preview({base:'/overswing/',preview:{host:'127.0.0.1',port:0}});
let browser;
try {
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',
    args:process.env.CHROME_NO_SANDBOX?['--no-sandbox','--disable-dev-shm-usage']:[]});
  for(const [w,h] of [[320,568],[390,844],[430,932]])await check(browser,server.resolvedUrls.local[0],w,h);
} finally {await browser?.close();await server.close();}
