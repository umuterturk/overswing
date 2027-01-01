// Run against a built game served at the first argument (including trailing slash).
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { unlockedWilds } from '../src/external/overswingJourney.js';
import { FINISHES } from '../src/premium/finishes.js';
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
  // Reproduce the missing paper layer on the reported level. Every finish
  // needs enough contrast for the SVG ink even when gradients aren't drawn.
  await page.setViewport({width:354, height:604, deviceScaleFactor:2, isMobile:true, hasTouch:true});
  await page.goto(base + '?showcase=3&gate=2');
  await page.waitForSelector('.machine .fan .paper .cardFace');
  await page.addStyleTag({content: '.machine .fan .paper { background-image:none !important }'});
  for (const {id} of FINISHES) {
    const contrast = await page.$$eval('.machine .fan .paper .cardFace', (faces, finish) => {
      document.documentElement.dataset.finish = finish;
      function luminance(color) {
        const [r,g,b] = color.match(/\d+/g).map(n => n/255)
          .map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4);
        return .2126*r + .7152*g + .0722*b;
      }
      return faces.map(face => {
        const stock = getComputedStyle(face.parentElement).backgroundColor;
        if (!stock.startsWith('rgb(')) return 0; // Transparent or translucent paper
        return (luminance(stock)+.05)/(luminance(getComputedStyle(face).fill)+.05);
      });
    }, id);
    assert.ok(contrast.length && Math.min(...contrast) >= 4.5, id + ' missing readable card stock');
  }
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
      if (gate === 1) {
        if (level === 1) await page.waitForSelector('.fan [data-hand-card]:enabled');
        const ability = ({2:'burn',8:'shield',12:'shuffle',17:'polarity'})[level];
        for (const id of [level >= 7 && 'summon', ability].filter(Boolean)) {
          const lesson = '.machine[data-lesson="' + id + '"]';
          const ready = lesson + ' .lessonPause[open] button[aria-disabled=false]';
          await page.waitForSelector(ready);
          await page.tap(ready);
          await page.waitForSelector(lesson,{hidden:true});
        }
      }
      const state = await page.evaluate(async () => {
        await document.fonts.ready;
        const $ = (s) => document.querySelector('.machine ' + s);
        const count = (s) => document.querySelectorAll('.machine ' + s).length;
        const problems = [];
        if ($('.tiers[data-equation],.openingProduct') && !document.querySelector('.machine.guidedSlots'))
          problems.push('Opening equation outside the tutorial');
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
          slots: count('.fan > *'), cards: count('.fan button'), locks: count('.fan .sealedSlot.chains'),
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
      assert.equal(state.flip, Number(level > 1 || gate === 3), key);
      assert.equal(state.wild, unlockedWilds(level).length, key);
      assert.equal(state.king, level >= 7, key);
      if (level > 1) assert.ok(state.cards + state.locks >= 6 && state.tiers === 3, key);
      if (level === 1) {
        assert.equal(state.slots, gate === 1 ? 6 : 4, key);
        assert.equal(state.cards, gate === 1 ? 2 : 4, key);
        assert.equal(state.tiers, gate - 1, key);
      }
      if (level === 30 && gate === 3) assert.equal(state.boss, 1);
      if (process.env.SHOTS)
        await page.screenshot({ path: process.env.SHOTS + '/' + key + '.png' });
    }
    console.log('30 boards OK at ' + width + 'x' + height + ', gate ' + gate);
  }
  // Gate 1 uses hand cards throughout. Sample each real flight, including
  // discards and both swings, before the short animation can leave the DOM.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
  for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true });
    await page.goto(base + '?showcase=1&gate=1');
    await page.waitForSelector('.fan [data-hand-card]:enabled');
    const watcher = await page.waitForSelector('.watcher .oe-sprite.lit img');
    assert.equal(await watcher.evaluate(img => getComputedStyle(img.parentElement).opacity), '1',
      'Loaded board portraits must be visible even before the next animation frame');
    await page.evaluate(() => {
      window.flights = [];
      new MutationObserver(records => {
        for (const node of records.flatMap(r => [...r.addedNodes])) {
          if (!node.matches?.('.os8-steer-flight')) continue;
          const [motion] = node.getAnimations();
          const face = node.querySelector('.cardFace');
          const bottom = document.querySelector('.dial').getBoundingClientRect().bottom;
          const samples = [];
          for (let i = 0; i <= 40; i++) {
            motion.currentTime = motion.effect.getTiming().duration * i / 40;
            const rect = face.getBoundingClientRect();
            samples.push({clearance:rect.top - bottom, width:rect.width});
          }
          window.flights.push({markup:face.outerHTML, samples});
          motion.currentTime = 0;
        }
      }).observe(document.body, {childList:true});
    });
    const slot = id => '.fan [data-hand-card="' + id + '"]';
    const position = id => page.$eval(slot(id), el => {
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height];
    });
    assert.match(await page.$eval('.gate1 .goal', el => el.textContent), /\/\s*22\b/);
    const order = width === 390 ? [31,25,11,2,3,23] : [25,31,2,11,3,23];
    for (const [i,id] of order.entries()) {
      const key = width + 'px card ' + id;
      await page.waitForSelector(slot(id) + ':enabled');
      assert.equal(await page.$$eval('.fan > *', els => els.length),6,key);
      if (i === 4) await page.waitForSelector(slot(23) + ':disabled', {visible:true});
      if (i === 5) {
        assert.equal(await page.$('.gate1 .bank'),null,key);
        assert.equal(await page.$$eval('.fan button', els => els.length),1,key);
      }
      const other = i % 2 === 0 ? order[i+1] : null;
      const before = other === null ? null : await position(other);
      const face = await page.$eval(slot(id)+' .cardFace', el => el.outerHTML);
      await page.tap(slot(id));
      await page.waitForFunction(n => window.flights.length === n, {}, i+1);
      const {markup,samples} = await page.evaluate(() => window.flights.at(-1));
      assert.equal(markup,face,key);
      assert.ok(samples.every(s => s.clearance >= -1 && s.width > 0), key+' overlaps dial');
      assert.ok(samples.at(-1).width < samples[0].width,key);
      await page.waitForSelector('.os8-steer-flight', {hidden:true});
      if (i === 4) {
        const swing = '.gate1[data-lesson="swing"] .lessonPause[open] button[aria-disabled=false]';
        await page.waitForSelector(swing);
        await page.tap(swing);
        await page.waitForSelector(slot(23) + ':enabled');
      }
      if (before) {
        const after = await position(other);
        assert.ok(before.every((v,j) => Math.abs(v-after[j]) < 1),key+' displaced the other card');
      }
    }
    await page.waitForSelector('.gate1.done[data-lesson=bank] .bank:enabled');
    assert.ok(await watcher.evaluate(img => img.isConnected), 'Card plays remounted the rival');
    assert.equal(await page.$('.lessonPause[open]'),null);
    assert.match(await page.$eval('.furnace',el=>el.getAttribute('aria-label')), /Pendulum at 3 left/);
    assert.match(await page.$eval('.tiers .SWING',el=>el.textContent), /×3/);
    await page.tap('.gate1 .bank:enabled');
    await page.waitForSelector('.brokenGate');
    console.log('Opening sockets and card flights OK at ' + width);
  }
  // Losing the shared chapter painting or the king's custom dial must not
  // cost a level transition. Test the same board before and after reconnect.
  await page.setBypassServiceWorker(true);
  await page.setCacheEnabled(false);
  await page.setRequestInterception(true);
  let blocked;
  const intercept = request => request.resourceType() === 'image' && blocked?.test(request.url())
    ? request.abort() : request.continue();
  page.on('request', intercept);
  for (const [level, art] of [[3, /\/chapters[-.]/], [30, /\/throne[-.]/]]) {
    blocked = art;
    await page.goto(base + '?showcase=' + level + '&gate=2');
    const painting = await page.waitForSelector('.boardPainting img[hidden]');
    const failedUrl = await painting.evaluate(img => img.src);
    await page.waitForSelector('.watcher .oe-sprite.lit img');
    assert.match(await painting.evaluate(img => getComputedStyle(img.parentElement).backgroundImage), /url\(/);
    blocked = null;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForFunction(img => !img.hidden && img.naturalWidth > 0, {}, painting);
    assert.notEqual(await painting.evaluate(img => img.src), failedUrl, 'WebKit caches failed image URLs');
    assert.equal(await page.$$eval('.watcher', nodes => nodes.length), level === 30 ? 0 : 1);
  }
  page.off('request', intercept);
  await page.setRequestInterception(false);
  await page.setCacheEnabled(true);
  await page.setBypassServiceWorker(false);
  // Switching motion settings mid-game must clear even the old off-centre flame.
  await page.goto(base + '?showcase=1&gate=3');
  const fire = '.furnace > canvas';
  const canvas = await page.waitForSelector(fire);
  const lit = (canvas) => canvas.getContext('2d')
    .getImageData(0, 0, canvas.width, canvas.height).data.some(v => v);
  await page.waitForFunction(lit, {polling:100}, canvas);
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
