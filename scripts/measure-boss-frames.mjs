// Run after npm run build. See docs/boss-frames.md. No public URL or existing browser profile.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { cpus, platform, arch } from 'node:os';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { simulate } from '../src/studio/simulator.js';

import { bosses, cases } from './boss-frame-metrics.mjs';
const moves = {
  right: [-2, 5, 4],
  left: [2, 25, -4],
  zero: [-2, 1, 0],
  cross: [-2, 2, 1],
  snap: [7, 5, 0],
};

const key = 'card-game-lab.overswing.journey.v1';
const viewport = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const rounds = Number(process.env.ROUNDS || 3);
assert(Number.isInteger(rounds) && rounds > 0);
const out = resolve(process.argv[2] || 'boss-frames.json');
const builds = [{ label: 'candidate', root: process.cwd() }];
if (process.env.PARENT_DIR) builds.push({ label: 'parent', root: resolve(process.env.PARENT_DIR) });
const rates = [1, 4];
const parentSHA = 'dca004a367e8f1c8e1811fc169f8544bf768ab2d';

// Installed before the game loads. Observe the native timeline without seeking, pausing,
// sampling layout, forcing a repaint or synthesizing extra effects.
function observe({ run, progress, key }) {
  localStorage.setItem(key, JSON.stringify(run));
  localStorage.setItem('card-game-lab.overswing.journey-profile.v1', JSON.stringify(progress));
  localStorage.setItem('overswing_sound_v2', JSON.stringify({ musicVolume: 0, sfxVolume: 0 }));
  const m = (window.probe = {
    frames: [],
    tasks: [],
    strokes: {},
    casts: [],
    kicks: [],
    impacts: [],
    changes: [],
    hidden: document.hidden,
    events: [],
    longTaskAPI: PerformanceObserver.supportedEntryTypes.includes('longtask'),
  });
  document.addEventListener('visibilitychange', () => {
    m.hidden ||= document.hidden;
  });
  if (m.longTaskAPI)
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) m.tasks.push([e.startTime, e.duration]);
    }).observe({ type: 'longtask' });
  function frame(t) {
    m.frames.push([t, performance.now()]);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    const a = animate.apply(this, args);
    const [frames, options] = args;
    if (this.closest('.casting') && !m.cast) m.cast = performance.now();
    if (this.matches('.needle')) m.move = performance.now();
    if (this.matches('.biteTrace')) m.impacts.push(this.closest('[data-reset]').dataset.reset);
    if (this.matches('.furnace,.instrument') && frames[0]?.translate) {
      const kick = { target: this.className, delay: options.delay, duration: options.duration };
      m.kicks.push(kick);
      a.ready.then(
        () => {
          kick.start = a.startTime + options.delay;
        },
        () => {},
      );
      a.finished.then(
        () => {
          kick.finished = performance.now();
        },
        () => {},
      );
    }
    return a;
  };
  // Only count actual strokes on the two production canvases during a move.
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    const ctx = get.apply(this, args);
    const index = this.classList.contains('boardMotion')
      ? 1
      : this.width === 900 && this.height === 444
        ? 0
        : -1;
    if (ctx && args[0] === '2d' && index >= 0 && !Object.hasOwn(ctx, 'stroke')) {
      const stroke = ctx.stroke;
      ctx.stroke = function (...a) {
        if (m.move) {
          const pair = (m.strokes[document.timeline.currentTime] ||= [0, 0]);
          pair[index]++;
        }
        return stroke.apply(this, a);
      };
    }
    return ctx;
  };
  document.addEventListener('animationstart', (e) => {
    if (e.animationName === 'conjure' && e.target.matches('.bossRite')) {
      m.casts.push({ id: e.target.classList[1], at: performance.now() });
    }
    if (e.animationName !== 'veinBloom' || !e.target.closest('[data-reset="0"]')) return;
    const node = e.target;
    const animation = node.getAnimations().find((a) => a.animationName === 'veinBloom');
    m.bloom = { start: animation.startTime, period: animation.effect.getTiming().duration };
    let d = node.firstElementChild.getAttribute('d');
    new MutationObserver(() => {
      const next = node.firstElementChild.getAttribute('d');
      if (next && next !== d) m.changes.push(performance.now());
      d = next;
    }).observe(node.firstElementChild, { attributes: true, attributeFilter: ['d'] });
  });
  document.addEventListener('animationiteration', (e) => {
    if (e.target.closest('[data-reset="0"] .scarVeins')) m.events.push([e.animationName, performance.now()]);
  });
  document.addEventListener(
    'touchstart',
    () => {
      m.touch = performance.now();
    },
    { passive: true },
  );
  window.takeSample = () => {
    m.sync = performance.mark('overswing-sync').startTime;
    const { deal, lastAction } = JSON.parse(localStorage.getItem(key)).encounter.engineState;
    m.state = {
      position: deal.S,
      moves: deal.curse.moves,
      snap: !!lastAction?.snap,
      reset: !!(lastAction?.resetFour || lastAction?.zeroBreak),
      casting: !!document.querySelector('.casting'),
    };
    return m;
  };
}

async function sample(browser, build, name, rate, round) {
  const level = bosses.includes(name) ? 5 * (bosses.indexOf(name) + 1) : 5;
  const move = name === 'four' ? 'right' : moves[name] ? name : null;
  const { run, progress } = simulate({ level, gate: 3, royals: ['J', 'Q', 'K'] }, 'gate');
  const d = run.encounter.engineState.deal;
  [d.S, d.deck[d.pos]] = moves[move || 'right'];
  Object.assign(d, { W: 2, jackpotFactor: 3, flipFactor: 2 });
  if (!bosses.includes(name)) run.gateLosses[2] = 1;
  const p = await browser.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.url());
  });
  try {
    await p.setViewport(viewport);
    await p.setBypassServiceWorker(true);
    await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await p.emulateCPUThrottling(rate);
    await p.evaluateOnNewDocument(observe, { run, progress, key });
    await p.tracing.start({ categories: ['-*', 'viz', 'blink.user_timing'] });
    await p.goto(build.url, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.machine[data-level="' + level + '"]');
    // No host polling during the effect. Leave a buffer past the window for its final interval.
    const point =
      move &&
      (await p.$eval('.os8-flip', (el) => {
        const box = el.getBoundingClientRect();
        return [box.x + box.width / 2, box.y + box.height / 2];
      }));
    await p.evaluate(
      async (name, rate, isRetry) => {
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        for (let i = 0; i < 100 && (!probe.bloom || !probe.cast); i++) await sleep(50);
        if (!probe.bloom || !probe.cast) throw Error('Missing cast/vein animation');
        const until =
          name === 'four'
            ? probe.bloom.start + probe.bloom.period * (rate === 4 ? 0.655 : 0.7)
            : probe.cast + (isRetry ? 1300 : 2680);
        await sleep(Math.max(0, until - performance.now()));
      },
      name,
      rate,
      !bosses.includes(name),
    );
    if (move) {
      await p.touchscreen.tap(...point);
      await p.evaluate(() => new Promise((resolve) => setTimeout(resolve, 2450)));
    }
    const data = await p.evaluate(() => window.takeSample());
    const trace = JSON.parse(new TextDecoder().decode(await p.tracing.stop())).traceEvents;
    const sync = trace.find((e) => e.name === 'overswing-sync');
    assert(sync, 'No user timing synchronization mark');
    const draw = trace.filter((e) => e.name === 'DirectRenderer::DrawFrame' && e.ph === 'X');
    assert.equal(
      new Set(draw.map((e) => e.pid + '/' + e.tid)).size,
      1,
      'Missing or ambiguous Viz draw stream',
    );
    const draws = draw.map((e) => data.sync + (e.ts - sync.ts) / 1000).sort((a, b) => a - b);
    assert.deepEqual(errors, []);
    assert(!data.hidden && !data.state.casting);
    if (bosses.includes(name))
      assert.deepEqual(
        data.casts.map((c) => c.id),
        [name],
      );
    // The unmeasured 800 ms retry introduction can expire before the first paint.
    else assert(data.casts.every((c) => c.id === 'four'));
    if (move) {
      assert(data.touch && data.move && data.state.moves === 1, 'Missing touch or flip');
      assert.equal(data.state.position, moves[move][2]);
      assert.equal(data.state.snap, move === 'snap');
      const reset = !['cross', 'snap'].includes(move);
      assert.equal(data.state.reset, reset);
      assert.deepEqual(data.impacts, reset ? [String(data.state.position)] : []);
      assert.equal(data.kicks.length, move === 'cross' ? 0 : 1);
      if (reset) {
        const k = data.kicks[0];
        const old = build.sha === parentSHA;
        assert(k.start && k.finished && k.target.includes(old ? 'instrument' : 'furnace'));
        assert.deepEqual([k.delay, k.duration], old ? [210, 210] : [145, 340]);
      }
      // A stalled animation can miss the overlap entirely. Preserve that failure
      // and its timings in the report instead of dropping the slow trial.
      if (move === 'right')
        assert(data.events.some(([id]) => id === 'veinBloom') && data.changes.length, 'No fracture renewal');
    }
    return { build: build.label, name, level, action: move, rate, round, ...data, draws };
  } finally {
    await p.close();
  }
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: process.env.CHROME_NO_SANDBOX ? ['--no-sandbox', '--disable-dev-shm-usage'] : [],
});
const servers = [];
try {
  const client = await browser.target().createCDPSession();
  const { gpu } = await client.send('SystemInfo.getInfo');
  const report = {
    schema: 1,
    environment: {
      mode: 'headless Chromium mobile emulation',
      viewport,
      cpu: cpus()[0].model,
      platform: platform() + '-' + arch(),
      browser: await browser.version(),
      graphics: gpu.devices.map((g) => g.deviceString),
      compositing: gpu.featureStatus.gpu_compositing,
    },
    rounds,
    rates,
    cases,
    builds: [],
    samples: [],
    complete: false,
  };
  for (const b of builds) {
    b.sha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: b.root, encoding: 'utf8' }).trim();
    if (b.label === 'parent') assert.equal(b.sha, parentSHA);
    const cache = readFileSync(resolve(b.root, 'dist/sw.js'), 'utf8').match(
      /last-flame-cache-([a-f0-9]+)/,
    )[1];
    report.builds.push({ label: b.label, sha: b.sha, cache });
    const server = await preview({ root: b.root, preview: { host: '127.0.0.1', port: 0, open: false } });
    servers.push(server);
    b.url = 'http://127.0.0.1:' + server.httpServer.address().port + '/';
    const warm = await browser.newPage();
    await warm.setBypassServiceWorker(true);
    await warm.evaluateOnNewDocument(() =>
      localStorage.setItem('overswing_sound_v2', JSON.stringify({ musicVolume: 0, sfxVolume: 0 })),
    );
    await warm.goto(b.url, { waitUntil: 'networkidle0' });
    await warm.close();
  }
  const save = () => {
    writeFileSync(out + '.partial', JSON.stringify(report) + '\n');
    renameSync(out + '.partial', out);
  };
  if (process.env.RESUME === '1') {
    const previous = JSON.parse(readFileSync(out, 'utf8'));
    assert(!previous.complete);
    assert.deepEqual({ ...previous, samples: [] }, report, 'Mismatched environment, build or configuration');
    report.samples = previous.samples;
  }
  for (let round = 1; round <= rounds; round++) {
    for (const rate of round % 2 ? [...rates].reverse() : rates) {
      for (const name of cases) {
        for (const b of (round + rates.indexOf(rate)) % 2 ? builds : [...builds].reverse()) {
          // Only BoardMotion and the functional test changed. Pair the moves, skip redundant parent entrances.
          if (b.label === 'parent' && bosses.includes(name) && name !== 'four') continue;
          if (
            report.samples.some(
              (s) => s.round === round && s.rate === rate && s.build === b.label && s.name === name,
            )
          )
            continue;
          const s = await sample(browser, b, name, rate, round);
          report.samples.push(s);
          save();
          console.log(
            'round',
            round,
            rate + 'x',
            b.label,
            name,
            s.frames.length,
            'callbacks',
            s.draws.length,
            'draws',
          );
        }
      }
    }
  }
  report.complete = true;
  save();
} finally {
  await browser.close();
  for (const server of servers) await server.close();
}
