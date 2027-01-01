// Run against npm run build. Test the in-game switch separately from OS motion.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import {preview} from 'vite';
import {simulate} from '../src/studio/simulator.js';

const server = await preview({base:'/overswing/', preview:{host:'127.0.0.1',port:0}});
const base = server.resolvedUrls.local[0];
const RUN = 'card-game-lab.overswing.journey.v1';
const PROFILE = 'card-game-lab.overswing.journey-profile.v1';
const AUDIO = 'overswing_sound_v2';
let browser;
try {
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
    args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
  });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewport({width:360, height:800, deviceScaleFactor:2, isMobile:true, hasTouch:true});
  const tap = async selector => {
    await page.waitForSelector(selector, {visible:true});
    await page.tap(selector);
  };
  const setting = '.os-animation-setting';
  const toggle = async enabled => {
    await tap('.os-audio-settings-trigger');
    await page.waitForSelector(setting + '[aria-checked="' + !enabled + '"]');
    await tap(setting);
    await page.waitForSelector(setting + '[aria-checked="' + enabled + '"]');
    await tap('.os-audio-done');
    await page.waitForSelector('.os-audio-modal', {hidden:true});
  };
  const snapshot = () => page.evaluate(keys => keys.map(key => localStorage.getItem(key)), [RUN, PROFILE, AUDIO]);
  const active = '.machine .furnace';
  const verifyLight = async () => {
    await page.waitForSelector(active + ' .liveFlame');
    await page.waitForSelector(active + ' canvas', {hidden:true});
    assert.equal(await page.$(active + ' canvas'), null);
    assert.deepEqual(await page.$$eval(active, ([el]) => el.getAnimations({subtree:true})
      .filter(a => a.effect.getTiming().iterations === Infinity).map(a => a.animationName)), []);
    assert.ok(await page.$('[data-reset="0"] .bone'));
  };

  await page.goto(base);
  const fixture = simulate({level:3, gate:2}, 'gate');
  await page.evaluate(({run, progress}, r, p, a) => {
    localStorage.setItem(r, JSON.stringify(run));
    localStorage.setItem(p, JSON.stringify(progress));
    localStorage.setItem(a, JSON.stringify({musicVolume:0,sfxVolume:0}));
  }, fixture, RUN, PROFILE, AUDIO);
  await page.reload();
  await page.waitForSelector(active + ' .chapterAir');
  await tap('.fan [data-hand-card]:enabled:not(.unsafe)');
  await page.waitForSelector('.os8-flip-flight', {hidden:true});
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).encounter.engineState.deal.plays === 1, {}, RUN);
  const saved = await snapshot();
  await toggle(true);
  await verifyLight();
  assert.deepEqual(await snapshot(), saved, 'Changing animations must leave saves and audio untouched');
  await page.reload();
  await verifyLight();
  assert.equal((await snapshot())[0], saved[0], 'Reopening a light board changed the deal');

  // Observe short-lived elements even if a slow host misses the frame.
  await page.evaluate(() => {
    window.effects = {flights:0, overlays:0, swings:0};
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (node.matches?.('.os8-flip-flight')) effects.flights++;
        if (node.matches?.('.boardMotion, .curseFlight')) effects.overlays++;
      }
    }).observe(document.body,{childList:true,subtree:true});
    const animate = Element.prototype.animate;
    Element.prototype.animate = function(...args) {
      if (this.matches('.dial .needle')) effects.swings++;
      return animate.apply(this,args);
    };
  });
  await tap('.os8-flip:enabled');
  await page.waitForFunction(() => window.effects.flights > 0 && !document.querySelector('.os8-flip-flight'));
  assert.deepEqual(await page.evaluate(() => window.effects), {flights:1, overlays:0, swings:1});
  await toggle(false);
  await page.waitForSelector(active + ' .chapterAir');
  assert.equal(await page.$$eval(active + ' canvas', nodes => nodes.length), 2);
  // A lagging frame can arrive with a timestamp older than the synchronous
  // visibilitychange paint. That used to produce a negative smoke radius.
  await page.evaluate(async () => {
    const schedule = window.requestAnimationFrame;
    const sweep = document.querySelector('.needle').animate([{opacity:1},{opacity:1}], 2000);
    try {
      const stale = performance.now() - 600;
      window.requestAnimationFrame = cb => schedule(() => cb(stale));
      document.dispatchEvent(new Event('visibilitychange'));
    } finally {
      window.requestAnimationFrame = schedule;
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
    sweep.cancel();
  });
  // Respect the OS preference even with full effects selected.
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
  await page.reload();
  await page.waitForSelector(active + ' .chapterAir');
  await tap('.os8-flip:enabled');
  await page.waitForFunction(key => JSON.parse(localStorage.getItem(key)).encounter.engineState.deal.flips === 2, {}, RUN);
  assert.equal(await page.$('.os8-flip-flight, .boardMotion'), null);

  // Changing the preference also works on the smallest title screen if
  // the browser denies writes. No storage exception should escape the tap.
  await page.setViewport({width:320,height:568,isMobile:true,hasTouch:true});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);
  await page.goto(base + '?opening=1');
  await page.waitForSelector('.cover .cathedralDial canvas');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage unavailable', 'QuotaExceededError'); };
  });
  await toggle(true);
  assert.equal(await page.$('.cover .cathedralDial canvas'), null);
  await toggle(false);
  await page.waitForSelector('.cover .cathedralDial canvas');
  assert.deepEqual(errors, []);
  console.log('Reduce Animations OK: live toggle, save, reload, needle, flights, OS override, storage failure');
} finally {
  await browser?.close();
  await server.close();
}
