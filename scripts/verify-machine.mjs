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
        for (const face of document.querySelectorAll('.machine .fan .cardFace')) {
          const corners = face.querySelectorAll(':scope > g');
          if (corners.length !== 2) {
            problems.push('Missing card corner');
            continue;
          }
          const [top, bottom] = corners;
          const offset = top.getCTM().inverse().multiply(bottom.getCTM());
          const bounds = bottom.getBBox();
          if (offset.a < .99 || offset.d < .99 || offset.e <= 0 || offset.f <= 0 ||
              bounds.x + bounds.width + offset.e > 100 || bounds.y + bounds.height + offset.f > 140)
            problems.push('Rotated or clipped corner on ' + face.textContent);
        }
        return {
          problems,
          chapter: Number($('.furnace .chapterAir').dataset.chapter),
          gate: $('.gateTrack').textContent,
          wild: count('.os8-wild-action'),
          king: !!$('.os8-summon'),
          cards: count('.fan button'), locks: count('.fan .sealedSlot.chains'),
          faces: count('.fan button > .cardFace'),
          flip: count('.tiers .FLIP'),
          boss: count('[data-boss]'),
          tiers: count('.tiers button'),
          font: document.fonts.check('16px Patua'),
        };
      });
      assert.deepEqual(state.problems, [], key);
      assert.equal(state.chapter, Math.ceil(level / 6), key);
      assert.ok(state.gate.endsWith('GATE ' + gate + '/3') && state.font, key);
      assert.equal(state.faces, state.cards, key);
      assert.equal(state.flip, 1, key);
      assert.equal(state.wild, unlockedWilds(level).length, key);
      assert.equal(state.king, level >= 6, key);
      if (level > 1) assert.ok(state.cards + state.locks >= 6 && state.tiers === 3, key);
      if (level === 1 && gate === 1) assert.ok(!state.cards && state.tiers === 1, key);
      if (level === 30 && gate === 3) assert.equal(state.boss, 1);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + key + '.png' });
    }
    console.log('30 boards OK at ' + width + 'x' + height + ', gate ' + gate);
  }
  // Seek through every opening flip, including the angled cards and BANK cue.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true });
    await page.goto(base + '?showcase=1&gate=1');
    await page.waitForSelector('.board .flip');
    for (let n = 1; n <= 4; n++) {
      const key = width + 'px flip ' + n;
      await page.tap('.board .flip');
      await page.waitForSelector('.os8-table-flight .cardFace');
      const reveal = await page.evaluate(() => {
        const flight = document.querySelector('.os8-table-flight');
        const [animation] = flight.getAnimations();
        const turn = flight.querySelector('.os8-flip-face').getAnimations()
          .find(a => a.animationName === 'turnIvory');
        animation.pause();
        turn.pause();
        const face = flight.querySelector('.cardFace');
        const prompt = document.querySelector('.tray .prompt').getBoundingClientRect().top;
        const samples = [];
        for (let frame = 0; frame <= 40; frame++) {
          animation.currentTime = animation.effect.getTiming().duration * frame / 40;
          turn.currentTime = animation.currentTime;
          const rect = face.getBoundingClientRect();
          const style = getComputedStyle(flight);
          const matrix = new DOMMatrix(style.transform);
          samples.push({
            scale: Math.hypot(matrix.a, matrix.b),
            opacity: Number(style.opacity),
            bounds: [rect.left, rect.top, rect.width, rect.height],
            clear: rect.bottom <= prompt,
          });
        }
        animation.finish();
        return { samples, markup: face.outerHTML };
      });
      await page.waitForSelector('.os8-flip-flight', { hidden: true });
      const landed = await page.$eval('.pile .paper:last-child .cardFace', (face) => {
        const rect = face.getBoundingClientRect();
        return { markup: face.outerHTML, bounds: [rect.left, rect.top, rect.width, rect.height] };
      });
      assert.equal(landed.markup, reveal.markup, key);
      const { samples } = reveal;
      assert.ok(samples.every((s, i) => !i || s.scale >= samples[i - 1].scale - 0.001), key);
      assert.ok(samples.slice(22).every((s) => s.clear && s.opacity === 1), key);
      assert.ok(landed.bounds.every((v, i) => Math.abs(v - samples.at(-1).bounds[i]) < 1), key);
    }
    console.log('Table landings OK at ' + width);
  }
  // Switching motion settings mid-game must clear even the old off-centre flame.
  const fire = '.furnace > canvas';
  const lit = (canvas) => canvas.getContext('2d')
    .getImageData(0, 0, canvas.width, canvas.height).data.some(v => v);
  assert.ok(await page.$eval(fire, lit));
  // Check the actual opacity at draw time across multiple smoke lifetimes.
  const smoke = await page.$eval(fire, async (canvas) => {
    const ctx = canvas.getContext('2d');
    const draw = ctx.fillRect;
    let draws = 0, peak = 0;
    ctx.fillRect = function (...args) {
      if (this.fillStyle instanceof CanvasGradient) {
        draws++;
        peak = Math.max(peak, this.globalAlpha);
      }
      return draw.apply(this, args);
    };
    await new Promise(resolve => setTimeout(resolve, 2400));
    delete ctx.fillRect;
    return { draws, peak };
  });
  assert.ok(smoke.draws > 0 && smoke.peak <= .171, JSON.stringify(smoke));
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  // The browser delivers matchMedia changes asynchronously. An idle
  // needle already has the resting transform, so wait for the canvas.
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.furnace > canvas');
    return !canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some(v => v);
  }, { polling: 100 });
  assert.equal(await page.$eval(fire, lit), false);
  assert.equal(await saved(), initial);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
