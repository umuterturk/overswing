// Run against a local production build, using a disposable mobile browser profile.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { simulate } from '../src/studio/simulator.js';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
});
const base = process.argv[2] || 'http://127.0.0.1:4173/';
const errors = [];
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5500);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  const runKey = 'card-game-lab.overswing.journey.v1';
  const load = async (mode, heroId = 'warden') => {
    const fixture = simulate(
      {
        level: 30,
        gate: 3,
        heroId,
        royals: ['J', 'Q', 'K'],
        relics: ['vault_seal', 'swing_coil', 'jacks_lantern'],
      },
      mode,
    );
    const deal = fixture.run.encounter.engineState.deal;
    if (mode === 'gate') deal.deck.splice(deal.pos, 2, 2, 24);
    const seed = await page.evaluateOnNewDocument(
      ({ run, progress }, key) => {
        localStorage.setItem(key, JSON.stringify(run));
        localStorage.setItem(
          'card-game-lab.overswing.journey-profile.v1',
          JSON.stringify(progress),
        );
      },
      fixture,
      runKey,
    );
    await page.goto(base);
    await page.removeScriptToEvaluateOnNewDocument(seed.identifier);
    await page.waitForSelector('.machine');
    assert.equal(await page.$('.boardMotion'), null, 'No replay on load');
  };
  const tap = async (selector) => {
    await page.waitForSelector(selector + ':enabled');
    await page.tap(selector);
  };
  const check = async (name, delay = 240) => {
    await page.waitForSelector('.boardMotion');
    assert.equal(await page.$$eval('.boardMotion', (els) => els.length), 1);
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
    await page.waitForSelector('.boardMotion', { hidden: true });
    assert.deepEqual(errors, []);
    console.log(name, 'OK');
  };
  await load('gate', 'oracle');
  // The fire should keep drawing while idle without reading the computed
  // matrix on each frame. During a swing its rotation must follow the live pin.
  await page.evaluate(() => {
    const pin = document.querySelector('.dial .needle');
    const ctx = document.querySelector('.furnace > canvas').getContext('2d');
    const rotate = ctx.rotate;
    const style = window.getComputedStyle;
    const probe = window.fireProbe = { reads: 0, frames: 0, error: 0 };
    window.getComputedStyle = function (el, ...args) {
      if (el === pin) probe.reads++;
      return style.call(window, el, ...args);
    };
    ctx.rotate = function (angle) {
      probe.frames++;
      if (probe.checkMotion) {
        const matrix = new DOMMatrixReadOnly(style.call(window, pin).transform);
        probe.error = Math.max(probe.error, Math.abs(angle - Math.atan2(matrix.b, matrix.a)));
      }
      return rotate.call(this, angle);
    };
    probe.stop = () => {
      window.getComputedStyle = style;
      delete ctx.rotate;
    };
  });
  await page.waitForFunction(() => window.fireProbe.frames >= 6);
  assert.equal(await page.evaluate(() => {
    window.fireProbe.checkMotion = true;
    return window.fireProbe.reads;
  }), 0, 'Idle fire should reuse the resting angle');
  await tap('.os8-flip');
  await check('flip');
  await page.waitForFunction(() => window.fireProbe.reads > 0);
  assert.ok(await page.evaluate(() => {
    window.fireProbe.stop();
    return window.fireProbe.error < .001;
  }), 'Smoke and sparks must stay on the pin');
  await tap('.os8-flip');
  await check('jackpot', 745);
  assert.equal(await page.$eval('.loadout-details small', (e) => e.textContent), '1 / 2');
  assert.match(await page.$eval('.tiers .JACKPOT', (e) => e.innerText), /×[2-9]/);
  await tap('.os8-bank');
  await check('bank', 420);
  await load('snap');
  await tap('.os8-ability-shield');
  await tap('.tactic-confirm');
  await page.waitForSelector('.tactic-confirm',{hidden:true});
  await check('shield');
  await tap('.os8-flip');
  await check('absorb', 420);
  await page.waitForSelector('.shieldBlock');
  await load('snap');
  await tap('.os8-flip');
  await check('snap', 325);
  await load('bank');
  await tap('.os8-ability-shuffle');
  await tap('.tactic-confirm');
  await check('shuffle');
  await tap('.os8-ability-polarity');
  await tap('.os8-wild-polarity-cards button');
  await tap('.tactic-confirm');
  await check('polarity', 170);
  await load('bank');
  await tap('.fan button');
  await check('steer', 150);
  await tap('.os8-summon');
  await check('summon', 450);
  await load('gate');
  await tap('.os8-ability-shield');
  await tap('.tactic-confirm');
  await page.waitForSelector('.tactic-confirm',{hidden:true});
  await tap('.os8-flip');
  await check('rapid');
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await tap('.os8-flip');
  assert.equal(await page.$('.boardMotion,.os8-flip-flight'), null);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
