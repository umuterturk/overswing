// Run against the served production build, e.g. node scripts/verify-boss-rites.mjs http://127.0.0.1:4173/
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { simulate } from '../src/studio/simulator.js';

const base = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
});
const key = 'card-game-lab.overswing.journey.v1';
const errors = [];
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.evaluateOnNewDocument(() => {
    window.shots = [];
    window.shakes = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, options) {
      const result = animate.call(this, frames, options);
      if (this.matches('.furnace') && frames[0]?.translate) {
        const box = this.getBoundingClientRect();
        // Seek to both impacts so a busy headless renderer cannot skip a peak.
        const samples = [0.14, 0.37, 1].map(progress => {
          result.currentTime = options.delay + progress * options.duration;
          const current = this.getBoundingClientRect();
          return current.x - box.x + (current.width - box.width) / 2;
        });
        window.shakes.push(samples);
        result.currentTime = 0;
        result.play();
      }
      return result;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (Math.abs(this.buffer?.duration - 14.4) < 0.1) window.shots.push(args[1]);
      return start.apply(this, args);
    };
  });
  await p.goto(base);
  async function load(
    level,
    { gate = 3, position = -2, card = 5, reduce = false, mute = false, retry = false } = {},
  ) {
    const { run, progress } = simulate({ level, gate, royals: ['J', 'Q', 'K'] }, 'gate');
    const d = run.encounter.engineState.deal;
    d.S = position;
    d.deck[d.pos] = card;
    d.W = 2;
    d.jackpotFactor = 3;
    d.flipFactor = 2;
    if (retry) run.gateLosses[2] = 1;
    await p.emulateMediaFeatures([
      { name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' },
    ]);
    await p.evaluate(
      ({ key, run, progress, mute }) => {
        localStorage.setItem(key, JSON.stringify(run));
        localStorage.setItem('card-game-lab.overswing.journey-profile.v1', JSON.stringify(progress));
        localStorage.setItem(
          'overswing_sound_v2',
          JSON.stringify({ musicVolume: 0, sfxVolume: mute ? 0 : 65 }),
        );
      },
      { key, run, progress, mute },
    );
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.machine[data-level="' + level + '"]');
    await p.tap('.nameplate');
    const markers = await p.$$eval('.dial [data-reset]', (els) =>
      els.map((el) => {
        const needle = el.closest('svg').querySelector('.needle');
        if (!(el.compareDocumentPosition(needle) & Node.DOCUMENT_POSITION_FOLLOWING))
          throw Error('marker above needle');
        const num = Number(el.dataset.reset);
        const m = el.transform.baseVal.getItem(0).matrix;
        if (Math.abs((Math.atan2(m.b, m.a) * 180) / Math.PI - num * 7.8) > 0.01) throw Error('off tick');
        return num;
      }),
    );
    assert.deepEqual(markers, level === 5 && gate === 3 ? [-4, 0, 4] : [0]);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shot = async (name) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' });
  };
  const sizes = [
    [320, 568],
    [390, 844],
    [430, 932],
  ];
  for (const [i, id] of ['four', 'press', 'bell', 'hunger', 'chains', 'clock'].entries()) {
    const [width, height] = sizes[i % 3];
    await p.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await load(5 * (i + 1));
    await p.waitForSelector('.casting .bossRite.' + id, { visible: true });
    await p.waitForFunction(() => window.shots.length > 0);
    await wait(id === 'hunger' ? 70 : 550);
    await shot(id);
    const cues = await p.evaluate(() => window.shots);
    console.log(width, height, id, cues);
    assert.equal(cues.length, 1);
    assert.equal(Math.floor(cues[0] / 2.4), i);
    await p.waitForSelector('.casting', { hidden: true });
    if (i === 0) {
      await shot('ready');
      const vein = '[data-reset="0"] .scarVeins';
      const initial = await p.$eval(vein, (el) => el.firstChild.getAttribute('d'));
      await p.waitForFunction(
        (sel) => Number(getComputedStyle(document.querySelector(sel)).opacity) > 0.35,
        {},
        vein,
      );
      await shot('bloom');
      await p.waitForFunction(
        (sel, initial) => {
          const node = document.querySelector(sel);
          return node.firstChild.getAttribute('d') !== initial && getComputedStyle(node).opacity === '0';
        },
        {},
        vein,
        initial,
      );
      for (const [w, h] of [...sizes, sizes[0]]) {
        await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await p.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
        );
        await p.$$eval('.skullFace', (faces) => {
          const ref = faces[1].getScreenCTM();
          for (const face of faces) {
            const m = face.getScreenCTM(),
              origin = face.parentNode.getScreenCTM();
            const dx = origin.e - m.e,
              dy = origin.f - m.f;
            if (Math.abs(dx * m.d - dy * m.c) > 0.01 || dx * m.c + dy * m.d <= 0) throw Error('jaw off axis');
            if (
              Math.abs(Math.hypot(m.a, m.b) - ref.a) > 0.001 ||
              Math.abs(Math.hypot(m.c, m.d) - ref.d) > 0.001
            )
              throw Error('skull dimensions changed');
            if (face.querySelector('image').href.baseVal !== faces[1].querySelector('image').href.baseVal)
              throw Error('mismatched skull artwork');
          }
        });
      }
    }
    await p.tap('.os8-flip');
    await p.waitForFunction(
      (key) => JSON.parse(localStorage.getItem(key)).encounter.engineState.deal.curse.moves === 1,
      {},
      key,
    );
    if (!i) await shot('hit');
    assert.equal(await p.$('.casting'), null);
  }
  for (const [position, card, to] of [
    [-2, 5, 4],
    [2, 25, -4],
    [-2, 1, 0],
    [-2, 2, 1],
  ]) {
    const [width, height] = sizes[to === 4 ? 0 : to === -4 ? 1 : 2];
    await p.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await load(5, { position, card, retry: true, mute: true });
    assert.equal(await p.$eval('.machine', (el) => el.style.getPropertyValue('--rite')), '800ms');
    await p.tap('.os8-flip');
    await p.waitForFunction(
      (key) => JSON.parse(localStorage.getItem(key)).encounter.engineState.deal.curse.moves === 1,
      {},
      key,
    );
    const { deal: d, lastAction: a } = await p.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).encounter.engineState,
      key,
    );
    assert.equal(d.S, to);
    assert.equal(!!(a.resetFour || a.zeroBreak), to !== 1);
    if (to !== 1) assert.deepEqual([d.W, d.flipFactor, d.jackpotFactor], [0, 1, 1]);
    assert.equal(await p.$('.casting'), null);
    await wait(620);
    assert.deepEqual(await p.evaluate(() => window.shots), []);
    const shakes = await p.evaluate(() => window.shakes);
    assert.equal(shakes.length, to === 1 ? 0 : 1);
    if (shakes.length) {
      const travel = shakes[0].map(x => x * Math.sign(to - position));
      console.log('Reset', to, 'horizontal range (CSS px)', Math.min(...travel), Math.max(...travel));
      assert.ok(Math.max(...travel) > 7 && Math.min(...travel) < -4);
      assert.ok(Math.abs(travel.at(-1)) < 0.1);
    }
    await shot('land' + to);
  }
  await load(5, { gate: 2 });
  assert.equal(await p.$('.bossRite'), null);
  await load(5, { reduce: true, mute: true });
  assert.equal(await p.$('.casting'), null);
  assert.equal(
    await p.$$eval('.scarTick', (els) => els.flatMap((el) => el.getAnimations({ subtree: true })).length),
    0,
  );
  await p.tap('.os8-flip');
  await p.waitForFunction(
    (key) => JSON.parse(localStorage.getItem(key)).encounter.engineState.lastAction?.resetFour,
    {},
    key,
  );
  await wait(450);
  assert.deepEqual(await p.evaluate(() => window.shakes), []);
  assert.deepEqual(errors, []);
  console.log(
    'All six casts, audio offsets, touch, resets, crossing, mute, gate isolation and reduced motion passed.',
  );
} finally {
  await browser.close();
}
