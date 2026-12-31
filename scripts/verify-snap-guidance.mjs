// CHROME_PATH=/path/to/chromium node scripts/verify-snap-guidance.mjs http://127.0.0.1:4173/
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {EMPTY_JOURNEY_PROGRESS, levelPreview, startChallenge, startOpening, stepJourney} from '../src/external/overswingJourney.js';

const base = process.argv[2] || 'http://127.0.0.1:4173/';
const runKey = 'card-game-lab.overswing.journey.v1';
const profileKey = 'card-game-lab.overswing.journey-profile.v1';
const card = id => `.fan [data-hand-card="${id}"]`;
const play = (run, type, index) => stepJourney(run, {type:'PLAY', action:{type,index}});
const enter = run => stepJourney(run, {type:'SKIP_RELIC'});
const levelTwo = seed => enter(levelPreview('?level=2', seed).run);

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
        if (process.env.SHOTS) await page.screenshot({path:`${process.env.SHOTS}/snap-${width}-${name}.png`});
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
      await page.waitForSelector('.snapLesson[open] button[aria-disabled=false]',{visible:true});
      const edge = await state();
      assert.equal(edge.deal.S,10);
      assert.deepEqual(edge.deal.pot,[9]);
      assert.deepEqual(await page.$$eval('.fan .paper:has(.snapFracture)', buttons =>
        buttons.map(b => Number(b.dataset.handCard))), [11,5,3,17]);
      assert.match(await page.$eval('.snapLesson',el => el.innerText), /pot/i);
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
        await page.waitForSelector('.snapLesson[open] button[aria-disabled=false]');
        assert.deepEqual(await state(),edge);
      }
      // Tap directly over 8♦. Dismissal must never also play that card.
      const {x,y} = await page.$eval(card(17), el => {
        const r = el.getBoundingClientRect();
        return {x:r.x+r.width/2, y:r.y+r.height/2};
      });
      await page.touchscreen.tap(x,y);
      await page.waitForSelector('.snapLesson',{hidden:true});
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).seenScenes?.includes('lesson:snap'),{},profileKey);
      assert.deepEqual(await state(),edge);
      assert.match(await prompt(),/AT THE LIMIT/);
      assert.equal((await read(profileKey)).lifetimeGold,570);
      await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForSelector(card(17)+':enabled');
      assert.equal(await page.$('.snapLesson,.snapFracture'),null);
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
      assert.equal(await page.$('.snapLesson,.snapFracture'),null);
      await tap('.os8-flip:enabled');
      await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).encounter.engineState.lastAction.type === 'flip',{},runKey);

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
      // The public replay is isolated even after dismissing and taking a loss.
      if (width === 390) {
        const before = [await read(profileKey), await read(runKey)];
        await page.goto(base+'?showcase=2&snap=1',{waitUntil:'domcontentloaded'});
        await page.waitForSelector(card(9));
        assert.equal(await prompt(),'PLAY A CARD OR FLIP');
        await tap(card(9));
        await tap('.snapLesson[open] button[aria-disabled=false]');
        await tap(card(17));
        await page.waitForSelector('.instrument .broken');
        assert.deepEqual([await read(profileKey), await read(runKey)],before);
      }
      assert.deepEqual(errors,[]);
      console.log(`${width}×${height} ${reduced?'reduced':'normal'} motion passed: opener, Snap, reload, escape, Shield, trial and tutorial`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
