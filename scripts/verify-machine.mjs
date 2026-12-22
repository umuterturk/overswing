// Run against a built game served at the first argument (including trailing slash).
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { unlockedWilds } from '../src/external/overswingJourney.js';
const base = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.goto(base);
  const saved = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
  const initial = await saved();
  for (const [gate, width, height] of [
    [1, 320, 568],
    [2, 430, 932],
    [3, 390, 844],
  ]) {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true });
    for (let level = 1; level <= 30; level++) {
      const key = level + '-' + gate;
      await page.goto(base + '?showcase=' + level + '&gate=' + gate);
      await page.waitForSelector('.machine[data-level="' + level + '"]');
      const state = await page.evaluate(async () => {
        await document.fonts.ready;
        const $ = (s) => document.querySelector('.machine ' + s);
        const count = (s) => document.querySelectorAll('.machine ' + s).length;
        const problems = [];
        for (const el of document.querySelectorAll(
          '.machine :is(header button,.fan button,.tiers button,.os8-controls button,footer button,.loadout-slot,.loadout-details,.loadout-guide)',
        )) {
          const r = el.getBoundingClientRect();
          if (
            !r.width ||
            !r.height ||
            r.x < -1 ||
            r.right > innerWidth + 1 ||
            r.top < -1 ||
            r.bottom > innerHeight + 1 ||
            !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
            problems.push(el.className);
        }
        return {
          problems,
          gate: $('.gateTrack').textContent,
          wild: count('.os8-wild-action'),
          king: !!$('.os8-summon'),
          cards: count('.fan button'),
          faces: count('.fan button > .cardFace'),
          flip: count('.tiers .FLIP'),
          boss: count('[data-boss]'),
          tiers: count('.tiers button'),
          font: document.fonts.check('16px Patua'),
        };
      });
      assert.deepEqual(state.problems, [], key);
      assert.ok(state.gate.endsWith('GATE ' + gate + '/3') && state.font, key);
      assert.equal(state.faces, state.cards, key);
      assert.equal(state.flip, 1, key);
      assert.equal(state.wild, unlockedWilds(level).length, key);
      assert.equal(state.king, level >= 6, key);
      if (level > 1) assert.ok(state.cards >= 6 && state.tiers === 3, key);
      if (level === 1 && gate === 1) assert.ok(!state.cards && state.tiers === 1, key);
      if (level === 30 && gate === 3) assert.equal(state.boss, 1);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + key + '.png' });
    }
    console.log('30 boards OK at ' + width + 'x' + height + ', gate ' + gate);
  }
  // Compare the actual animated reveal with its destination at phone width.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  await page.goto(base + '?showcase=1&gate=1');
  await page.waitForSelector('.board .flip');
  await page.tap('.board .flip');
  await page.waitForSelector('.os8-flip-face .cardFace');
  const reveal = await page.evaluate(async () => {
    const flight = document.querySelector('.os8-flip-flight');
    const [animation] = flight.getAnimations();
    animation.pause();
    animation.currentTime = animation.effect.getTiming().duration * 0.45;
    const face = flight.querySelector('.cardFace');
    const bottom = face.getBoundingClientRect().bottom;
    const prompt = document.querySelector('.tray .prompt').getBoundingClientRect().top;
    animation.finish();
    return { clear: bottom <= prompt, markup: face.outerHTML };
  });
  assert.ok(reveal.clear, 'Flip must leave the tutorial prompt visible');
  await page.waitForSelector('.os8-flip-flight', { hidden: true });
  assert.equal(await page.$eval('.pile .cardFace', (face) => face.outerHTML), reveal.markup);
  assert.equal(await saved(), initial);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
