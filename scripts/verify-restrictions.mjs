// Serve dist after npm run build. Set CHROME_PATH for a custom Chromium binary.
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { simulate } from '../src/studio/simulator.js';

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
});
const base = process.argv[2] || 'http://127.0.0.1:4173/';
const key = 'card-game-lab.overswing.journey.v1';
const errors = [];
try {
  const p = await browser.newPage();
  await p.evaluateOnNewDocument(() => {
    // Count only socket measurements. Timing thresholds are noisy on CI,
    // but reading offset dimensions per particle always forces extra layouts.
    window.socketReads = 0;
    for (const name of ['offsetWidth', 'offsetHeight']) {
      const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, name);
      Object.defineProperty(HTMLElement.prototype, name, {
        ...descriptor,
        get() {
          if (this.classList.contains('ironSocket')) window.socketReads++;
          return descriptor.get.call(this);
        },
      });
    }
    new MutationObserver(() => {
      if (document.querySelector('.tollReset')) window.sawReset = true;
    }).observe(document, { childList: true, subtree: true });
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(5500);
  const wait = (t) => new Promise((resolve) => setTimeout(resolve, t));
  const has = async (s) => !!(await p.$(s));
  const content = (s) => p.$eval(s, (e) => e.textContent);
  const state = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)).encounter.engineState, key);
  async function checkSparks(lost) {
    const { count, reads, origins } = await p.evaluate(() => {
      const sparks = [...document.querySelectorAll('.slotSpark')];
      const origins = sparks.map(el => el.style.left + '/' + el.style.top);
      return { count: sparks.length, reads: window.socketReads, origins: new Set(origins).size };
    });
    assert.equal(count, 12 * lost);
    assert.equal(origins, lost);
    assert.ok(reads <= 2 * lost, 'Measure each broken slot at most once per dimension');
  }
  async function load(level, mode = 'gate', options = {}) {
    const { run, progress } = simulate(
      { level, gate: options.gate || 3, royals: ['J', 'Q', 'K'], relics: options.relics || [] },
      mode,
    );
    if (options.retry) run.gateLosses[0] = 1;
    options.edit?.(run.encounter.engineState.deal);
    // Seed the incoming page before React reads its save. The outgoing page
    // can still be committing progress while the next scenario is prepared.
    const seed = await p.evaluateOnNewDocument(
      ({ key, run, progress }) => {
        localStorage.setItem(key, JSON.stringify(run));
        localStorage.setItem('card-game-lab.overswing.journey-profile.v1', JSON.stringify(progress));
      },
      { key, run, progress },
    );
    await p.goto(base, { waitUntil: 'domcontentloaded' });
    await p.removeScriptToEvaluateOnNewDocument(seed.identifier);
    await p.waitForSelector('.machine[data-level="' + level + '"]');
    assert.deepEqual(errors, []);
  }
  for (const [width, height] of [
    [390, 844],
    [320, 568],
  ]) {
    await p.setViewport({ width, height, isMobile: true, hasTouch: true });
    await load(6, 'gate', { gate: 1 });
    await p.waitForSelector('.slotStage[data-loss="2"]');
    await checkSparks(2);
    await p.waitForSelector('.slotStage', { hidden: true });
    assert.equal((await p.$$('.fan .paper')).length, 6);
    await load(6, 'gate', { gate: 1, retry: true });
    assert(!(await has('.ironSocket')));
    await load(3, 'gate', { gate: 1 });
    assert.equal((await p.$$('.scorchedArc')).length, 2);
    await p.waitForSelector('.curseFlight');
    await p.waitForSelector('.curseFlight', {hidden:true});
    await load(4, 'gate', {gate:1});
    assert(!(await has('.flipChain')));
    assert.equal(await content('.os8-flip:enabled .flipCount'), '18');
    await p.waitForSelector('.curseFlight');
    await p.tap('.os8-flip');
    await p.waitForFunction(() => document.querySelector('.flipCount')?.textContent==='17');
    await p.waitForSelector('.curseFlight',{hidden:true});
    await load(4, 'gate', { edit: (d) => (d.flips = 17) });
    await p.tap('.os8-flip');
    await p.waitForSelector('.os8-flip:disabled .flipCount');
    assert.equal(await content('.flipCount'), '0');
    await load(15, 'bank');
    assert(await has('[data-bell-warning] .tollMarks .due'));
    await p.tap('.os8-flip');
    await p.waitForFunction(() => !document.querySelector('[data-bell-warning]'));
    assert.equal((await state()).deal.bellCount, 0);
    assert.equal(await p.evaluate(() => window.sawReset), true);
    await load(30, 'gate', { edit: (d) => (d.curse.moves = 17) });
    assert.equal(await content('.bankDial[data-urgent]'), '5');
    await p.tap('.os8-flip');
    await p.waitForFunction(() => document.querySelector('.bankDial')?.textContent === '4');
    for (const level of [30, 11]) {
      await load(level, 'bank');
      assert(
        await p.$eval('.os8-bank', (el) => {
          const badge = el.querySelector('.bankDial,.bankLevy').getBoundingClientRect();
          const warning = el.querySelector('em');
          return (
            warning.getBoundingClientRect().right <= badge.left &&
            warning.scrollWidth <= warning.clientWidth + 1
          );
        }),
        'Bank warning overlaps badge at ' + width + ' on ' + level,
      );
    }
    assert.equal(await content('.bankLevy'), '−10%');
    await p.tap('.os8-bank');
    await p.waitForSelector('.cardBurn');
    await p.waitForSelector('.slotStage[data-loss="1"]');
    await checkSparks(1);
    assert.match(await content('.taxSplit'), / − 7 = /);
    const after = await state();
    assert.equal(after.deal.handCap, 7);
    assert.equal(after.lastAction.taxPaid, 7);
    assert(!after.deal.hand.includes(after.lastAction.dropped));
    await p.waitForSelector('.slotStage', { hidden: true });
    await p.reload();
    await p.waitForSelector('.machine');
    assert(!(await has('.slotStage[data-loss]')));
    await load(25, 'bank', { edit: (d) => d.hand.pop() });
    await p.tap('.os8-bank');
    await p.waitForSelector('.goldSlot');
    assert(!(await has('.cardBurn')));
    assert.equal((await p.$$('.sealedSlot')).length, 2);
    await load(12, 'bank', { relics: ['vault_seal'] });
    await p.tap('.os8-bank');
    await p.waitForSelector('.vaultWard');
    assert(!(await has('.goldSlot')));
    await load(14, 'bank', {
      edit: (d) => {
        d.pot = [9, 8, 7, 6];
        d.W = 4;
      },
    });
    await p.waitForSelector('[data-guard]');
    await p.tap('.os8-bank');
    await p.waitForFunction(
      (k) => JSON.parse(localStorage.getItem(k)).encounter.engineState.lastAction.type === 'bank',
      {},
      key,
    );
    assert.equal((await state()).deal.handCap, 8);
    assert(!(await has('.goldSlot')));
    await load(17, 'bank', {
      edit: (d) => {
        d.handCap = 2;
        d.hand = d.hand.slice(0, 1);
      },
    });
    assert.equal(await content('.bankLevy'), '−15%');
    await p.tap('.os8-bank');
    await wait(220);
    assert(!(await has('.goldSlot')));
    assert.equal(await content('.fan .emptySocket'), '');
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await load(11, 'bank');
    await p.tap('.os8-bank');
    await wait(230);
    assert(!(await has('.slotStage,.cardBurn')));
    assert.equal((await state()).deal.handCap, 7);
    await p.emulateMediaFeatures([]);
    assert.deepEqual(errors, []);
    console.log(width, height, 'passed');
  }
} finally {
  await browser.close();
}
