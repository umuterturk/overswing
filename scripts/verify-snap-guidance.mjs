// CHROME_PATH=/path/to/chromium node scripts/verify-snap-guidance.mjs http://127.0.0.1:4173/
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {label} from '../src/external/engines.js';
import {sayDirection} from '../src/forge/direction.js';
import {EMPTY_JOURNEY_PROGRESS, levelPreview, startChallenge, startOpening, stepJourney} from '../src/external/overswingJourney.js';

const base = process.argv[2] || 'http://127.0.0.1:4173/';
const runKey = 'card-game-lab.overswing.journey.v1';
const profileKey = 'card-game-lab.overswing.journey-profile.v1';
const card = id => `.fan [data-hand-card="${id}"]`;
const play = (run, type, index) => stepJourney(run, {type:'PLAY', action:{type,index}});
const enter = run => stepJourney(run, {type:'SKIP_RELIC'});
const levelTwo = seed => enter(levelPreview('?level=2', seed).run);
const warning = '.snapLesson[open] button[aria-disabled=false]';
const lessonParts = '.snapLesson,.snapGhost,.snapBoundary,.snapRoute,.snapExample,.snapFracture';

async function checkGhost(page, from, to, limit, id) {
  await page.waitForSelector(warning,{visible:true});
  const copy = await page.$eval('.snapLesson',el => el.innerText);
  assert.doesNotMatch(copy,/cracked/i);
  assert.match(copy,new RegExp('past '+Math.abs(limit)+' on either side','i'));
  assert.match(copy,/breaks the chain/i);
  assert.match(copy,/lose your pot/i);
  assert.deepEqual(await page.$$eval('.dial .snapGhost',nodes => nodes.map(({dataset:d}) =>
    [Number(d.from),Number(d.to),Number(d.limit),Number(d.card)])), [[from,to,limit,id]]);
  assert.deepEqual(await page.$$eval('.fan .snapExample',nodes => nodes.map(el =>
    Number(el.closest('[data-hand-card]').dataset.handCard))),[id]);
  assert.deepEqual(await page.$$eval('.snapRoute > span',nodes => nodes.map(el => el.textContent)),
    [sayDirection(from),label(id),sayDirection(to)]);
  assert.equal(await page.$eval('.snapRoute',el => el.hasAttribute('data-left')),to < from);
}

// Observe actual frames rather than seeking the CSS keyframes. Each overrun
// must be followed by a return to the starting position before it can count again.
async function checkMotion(page, from, limit, reduced) {
  const result = await page.evaluate(async (from,limit,reduced) => {
    const real = document.querySelector('.dial .needle');
    const ghost = document.querySelector('.snapGhostArm');
    const synced = ['.snapExample','.snapGhostArm','.snapBoundary','.snapLesson .snapHalf'].every(selector => {
      const style = getComputedStyle(document.querySelector(selector));
      if (reduced) return style.animationName === 'none';
      return style.animationName !== 'none' && style.animationDuration === '3s' &&
        style.animationDelay === '0s' && style.animationIterationCount === 'infinite';
    });
    const angle = el => {
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      return Math.sign(limit)*Math.atan2(matrix.b,matrix.a)*180/Math.PI;
    };
    const boundary = Math.abs(limit) * 7.8;
    const origin = Math.sign(limit) * from * 7.8;
    const start = performance.now();
    let deviation = 0, peak = -Infinity, low = Infinity, passes = 0, over = false;
    do {
      await new Promise(requestAnimationFrame);
      const value = angle(ghost);
      deviation = Math.max(deviation,Math.abs(angle(real)-origin));
      peak = Math.max(peak,value);
      low = Math.min(low,value);
      if (value > boundary + .5 && Number(getComputedStyle(ghost).opacity) > .5) over = true;
      if (over && value < origin+1) { passes++; over = false; }
    } while (performance.now()-start < (reduced ? 350 : 6800) && passes < 2);
    return {synced, deviation, peak, low, passes, over};
  }, from,limit,reduced);
  assert.ok(result.synced,'Card, ghost, boundary and chain must use the same motion setting');
  assert.ok(result.deviation < .2,'The real needle moved during the preview');
  assert.ok(result.peak > Math.abs(limit)*7.8 && result.peak < 90,'The ghost must cross the boundary and stay in the dial');
  if (reduced) assert.ok(result.over && result.peak-result.low < .1,'Reduced motion must keep a visible static ghost');
  else assert.equal(result.passes,2,'Expected two distinct ghost swings in the 3s loop');
}

// Exercise the separate scripted escape hint at the first all-black hand.
function escapeLesson() {
  let run = startOpening(21, EMPTY_JOURNEY_PROGRESS, true);
  for (let i = 0; i < 6; i++) run = play(run, 'steer', 0);
  run = enter(stepJourney(play(run, 'bank'), {type:'FINISH_GATE'}));
  for (let i = 0; i < 2; i++) run = play(run, 'steer', 1);
  for (let i = 0; i < 2; i++) run = play(run, 'flip');
  return enter(stepJourney(play(run, 'bank'), {type:'FINISH_GATE'}));
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox','--disable-dev-shm-usage'] : [],
});
try {
  for (const [width,height,reduced] of [[320,568,true], [390,844,false], [430,932,false]]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(20000);
      await page.setViewport({width,height,deviceScaleFactor:2,hasTouch:true,isMobile:true});
      await page.emulateMediaFeatures([{name:'prefers-reduced-motion', value:reduced?'reduce':'no-preference'}]);
      const read = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
      const state = async () => (await read(runKey)).encounter.engineState;
      const shot = async name => {
        if (!process.env.SHOTS) return;
        // Capture the overrun, not the pause between loops.
        if (!reduced && await page.$('.snapGhost')) {
          await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.snapFlash')).opacity) > .25);
        }
        await page.screenshot({path:`${process.env.SHOTS}/snap-${width}-${name}.png`});
      };
      const tap = async selector => {
        await page.waitForSelector(selector,{visible:true});
        await page.tap(selector);
      };
      const load = async (run, progress) => {
        await page.evaluate((r,p,run,progress) => {
          localStorage.setItem(r, JSON.stringify(run));
          localStorage.setItem(p, JSON.stringify(progress));
        }, runKey, profileKey, run, progress);
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForSelector('.machine .fan button:enabled');
      };
      const prompt = () => page.$eval('.tray .prompt', el => el.innerText.trim());
      await page.goto(base,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('.cover .play');

      // Seed 11 reproduces the review's 10♥ → 8♦. Start with an unseen Burn
      // lesson and use ordinary touch input for every action in this deal.
      await load(levelTwo(11), levelPreview('?level=2',11).progress);
      await tap('[data-lesson=burn] .lessonPause[open] button[aria-disabled=false]');
      await page.waitForSelector('.lessonPause',{hidden:true});
      assert.equal(await prompt(),'PLAY A CARD OR FLIP');
      assert.ok(await page.$('.os8-flip:enabled'));
      assert.equal(await page.$('.snapLesson,.fan .unsafe'),null);
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.$eval('.tray .prompt', el =>
        el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1), 'Opener clipped');
      await shot('choice');
      await tap(card(9));
      if (!reduced) {
        // A rapid second click during the reveal must not skip the warning.
        await page.waitForSelector('.snapLesson[open] button');
        await page.$eval('.snapLesson button', el => {
          if (el.getAttribute('aria-disabled') === 'true') el.click();
        });
      }
      await checkGhost(page,10,12,10,11);
      const edge = await state();
      assert.equal(edge.deal.S,10);
      assert.deepEqual(edge.deal.pot,[9]);
      assert.deepEqual(await page.$$eval('.fan .paper:has(.snapFracture)', buttons =>
        buttons.map(b => Number(b.dataset.handCard))), [11,5,3,17]);
      const layout = await page.evaluate(() => {
        const caption = document.querySelector('.snapLesson .lessonCaption').getBoundingClientRect();
        const hand = document.querySelector('.fan').getBoundingClientRect();
        const animated = selector => getComputedStyle(document.querySelector(selector)).animationName !== 'none';
        return {
          fits: caption.left >= 0 && caption.right <= innerWidth && caption.top >= 0 && caption.bottom <= hand.top,
          chain: animated('.snapLesson .snapHalf'),
          fracture: animated('.snapFracture'),
        };
      });
      assert.deepEqual(layout,{fits:true,chain:!reduced,fracture:!reduced});
      await shot('warning');

      if (reduced) {
        // An interruption before acknowledgement must not consume the lesson.
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForSelector(warning);
        assert.deepEqual(await state(),edge);
      }
      // Tap directly over 8♦. Dismissal must never also play that card.
      const {x,y} = await page.$eval(card(17), el => {
        const r = el.getBoundingClientRect();
        return {x:r.x+r.width/2, y:r.y+r.height/2};
      });
      await page.touchscreen.tap(x,y);
      await page.waitForSelector('.snapLesson',{hidden:true});
      assert.equal(await page.$(lessonParts),null);
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).seenScenes?.includes('lesson:snap'),{},profileKey);
      assert.deepEqual(await state(),edge);
      assert.match(await prompt(),/AT THE LIMIT/);
      assert.equal((await read(profileKey)).lifetimeGold,570);
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForSelector(card(17)+':enabled');
      assert.equal(await page.$(lessonParts),null);
      await tap(card(17));
      await page.waitForSelector('.instrument .broken');
      const snap = await state();
      assert.equal(snap.lastAction.snap,true);
      assert.equal(snap.lastAction.lostPayout,10);
      assert.deepEqual(snap.deal.pot,[]);

      // Different run on the same profile. 9♣, 6♦, 7♠ leave four black
      // cards at −10. Neither a new run nor a new direction repeats the cue.
      let left = levelTwo(61);
      for (const id of [38,15]) left = play(left,'steer',left.encounter.engineState.deal.hand.indexOf(id));
      await load(left,await read(profileKey));
      await tap(card(26));
      await page.waitForFunction(() => document.querySelector('.tray .prompt')?.innerText.includes('BANK OR FLIP'));
      assert.equal(await page.$$eval('.fan .unsafe:enabled',els => els.length),4);
      assert.equal(await page.$(lessonParts),null);
      await tap('.os8-flip:enabled');
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).encounter.engineState.lastAction.type === 'flip',{},runKey);

      // A real L7 deal has a tighter limit. Only the 4♣ will overshoot after 5♠.
      const narrow = levelPreview('?level=7',394);
      await load(enter(narrow.run),{...narrow.progress,seenScenes:['button:summon']});
      await tap(card(24));
      await checkGhost(page,-5,-9,-8,33);
      if (width === 390) {
        const before = [await read(profileKey),await read(runKey)];
        await checkMotion(page,-5,-8,reduced);
        assert.deepEqual([await read(profileKey),await read(runKey)],before);
      }
      await shot('left');
      await tap(warning);
      await page.waitForSelector(lessonParts,{hidden:true});

      // An unseen lesson must not claim an armed Shield will lose the pot.
      const shield = levelPreview('?level=9',5);
      const armed = stepJourney(enter(shield.run),{type:'USE_WILD',wildId:'shield'});
      assert.ok(armed.wildShieldArmed);
      await load(armed,{...shield.progress,seenScenes:['button:shield','button:summon']});
      await page.waitForSelector('.fan .unsafe:enabled');
      assert.equal(await page.$('.snapLesson'),null);
      await tap(card(9));
      await page.waitForSelector('.shieldBlock');
      assert.ok((await state()).lastAction.shielded);

      // Trials use independent rules and should not consume the campaign lesson.
      const trial = enter(startChallenge('endless','warden',7));
      await load(trial,EMPTY_JOURNEY_PROGRESS);
      await tap(card(9));
      await page.waitForSelector('.fan .unsafe:enabled');
      assert.equal(await page.$('.snapLesson'),null);
      await load(escapeLesson(),EMPTY_JOURNEY_PROGRESS);
      await tap(card(25));
      await page.waitForSelector('.gate3 .flip:enabled .finger');
      assert.match(await prompt(), /Try Flip/i);
      assert.equal(await page.$('.snapLesson'),null);
      // Replay the screenshot. Two ghost swings must cost nothing. After
      // dismissal the same hand offers both a safe 2♦ and a real Snap on 4♥.
      const before = [await read(profileKey), await read(runKey)];
      await page.goto(base+'?showcase=2&snap=1',{waitUntil:'domcontentloaded'});
      await checkGhost(page,7,11,10,3);
      const board = () => page.evaluate(() => ({
        cards:[...document.querySelectorAll('.fan [data-hand-card]')].map(el=>Number(el.dataset.handCard)),
        scores:[...document.querySelectorAll('.math > span')].map(el=>parseInt(el.lastChild.textContent,10)),
      }));
      const start = await board();
      assert.deepEqual(start,{cards:[11,5,3,9,26],scores:[9,2,18]});
      await checkMotion(page,7,10,reduced);
      assert.deepEqual(await board(),start);
      assert.deepEqual([await read(profileKey),await read(runKey)],before);
      await shot('seven');
      await tap(warning);
      await page.waitForSelector('.snapLesson',{hidden:true});
      assert.equal(await page.$(lessonParts),null);
      assert.deepEqual(await board(),start);
      await tap(card(11));
      await page.waitForFunction(() => document.querySelector('.needle text')?.textContent === '9');
      assert.equal(await page.$(lessonParts),null);
      await page.reload({waitUntil:'domcontentloaded'});
      await tap(warning);
      await tap(card(3));
      await page.waitForSelector('.instrument .broken');
      assert.match(await page.$eval('.instrument .broken',el => el.textContent),/11/);
      assert.deepEqual([await read(profileKey), await read(runKey)],before);
      assert.deepEqual(errors,[]);
      console.log(`${width}×${height} ${reduced?'reduced':'normal'} motion passed: opener, Snap, ghost replay, left limit, reload, escape, Shield, trial and tutorial`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
