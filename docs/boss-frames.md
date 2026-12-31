# Overswing live frame regression

The release and existing geometry test are unchanged. Run this opt-in test from the repository root with Node 22.13+ and a dedicated headless Chrome or Chromium. The harness uses the existing Vite and Puppeteer dependencies. It serves the built game on loopback in a temporary browser profile, seeds the simulator save and mutes audio. It never accesses the live site.

## Reproduce

```sh
npm ci
npm run build
export CHROME_PATH=/path/to/chromium
node scripts/measure-boss-frames.mjs /tmp/frames.json
node scripts/check-boss-frames.mjs /tmp/frames.json /tmp/summary.json
```

Use a fresh output path. Like the geometry script, the runner honors CHROME_NO_SANDBOX=1 for isolated containers that require it. Prefer the browser sandbox. A supported Chromium trace includes the Viz DirectRenderer::DrawFrame complete event on one display thread. If that source or the clock sync mark is missing, the capture fails. There is no synthetic fallback. Run on an otherwise idle, fixed 60 Hz machine and use the same browser, renderer and power profile for comparisons.

For a paired comparison with the parent of the December 24 recoil change, first build that version in a separate worktree. A shallow clone must include the parent.

```sh
git worktree add --detach ../recoil-parent dca004a367e8f1c8e1811fc169f8544bf768ab2d
(cd ../recoil-parent && npm ci && npm run build)
PARENT_DIR=../recoil-parent node scripts/measure-boss-frames.mjs /tmp/paired.json
node scripts/check-boss-frames.mjs /tmp/paired.json /tmp/paired-summary.json
```

The candidate and parent use the same fixture code. The original change only touched BoardMotion and its verification script. Each round alternates CPU order and which build goes first. The parent runs only the five move scenarios, including the level 5 entrance. Comparing a different revision requires compatible save and animation contracts. Run the functional checks separately with `node --test tests/boss-frame-metrics.test.mjs` and the existing `scripts/verify-boss-rites.mjs` against a served build.

The default is three rounds. Set ROUNDS=5 or higher for follow-up. Raw data is checkpointed after each successful sample. For an interrupted capture, repeat the identical command with RESUME=1 and the same output. Use a new run after changing the measurements. The checker rejects partial, duplicate or missing samples. One or two rounds are exploratory and return code 2. A complete run returns 1 on a budget miss and 0 on success. The summary is written before a budget failure. No check is wired to the Pages workflow.

## What is exercised

- A 390 × 844 CSS pixel touch viewport at DPR 2, with native animation timing and no motion reduction. Chromium runs at normal speed and at 4× CDP CPU slowdown. This changes CPU scheduling on a desktop host. GPU speed, thermals, refresh behavior and device-specific browser behavior remain untested.
- Gate 3 at levels 5, 10, 15, 20, 25 and 30. Each fresh introduction must emit the matching CSS conjure event. The 2.4 s cast window begins at the first Web Animation while casting. The active window begins when the CSS animationstart event is received and ends at the scheduled cast deadline. Onset includes mount and scheduling work. It is not time to first visible pixel.
- Touch flips land on +4, −4 and 0 with multipliers armed. A crossing ends at +1 and must not reset. A SNAP uses the distinct instrument shake. Touch windows cover 1 s from touchstart on both builds. The 800 ms retry introduction on the last four cases is unmeasured setup. The harness checks the saved move, target, reset or SNAP flag, bite trace and recoil animation where applicable.
- The candidate furnace moves for 340 ms after a 145 ms delay. The old instrument moves for 210 ms after 210 ms. Compare the same one-second touch windows for regressions. Separate recoil windows use each native animation's actual start time and duration. The maximum and counter-kick holds occupy 8–20% and 32–42% of the new animation. A timestamp in a hold only establishes a draw or callback opportunity. The geometry script verifies the displacement separately.
- The +4 flip is timed to overlap the zero marker's natural 71–95% bloom. Different tap lead times compensate for CPU slowdown. The test requires simultaneous strokes from the needle spark and board effect canvases on the same document timeline tick during the bloom and recoil. It independently requires path regeneration and a veinBloom iteration. The renewal window covers 92% of the first cycle through 200 ms after its end. The bloom window includes the flip. It cannot attribute the cost to fractures alone.
- Instrumentation observes native Web Animations, CSS events, SVG mutations, long tasks and strokes. No clock seeking, slowMo, screenshots or per-frame geometry queries are used. The tracer and counters add overhead to both builds. The bundle is warmed, each scenario navigates afresh, and the service worker is bypassed. This is a visual workload with audio off.

## Reading the results

The raw frames array stores the rAF timeline timestamp and actual callback arrival from performance.now(). The draws array stores browser compositor draw starts aligned to the page clock with one User Timing mark. Draws can continue when the main thread is late. They do not prove that new canvas content or specific pixels reached a physical display. Strokes are counts keyed by document time, with needle first and board second. Long tasks can overlap several windows. Do not sum overlapping windows.

Gaps are clipped at both boundaries, so a freeze covering the entire window counts. Draw rate counts events in a half-open window. A short window can have a rate slightly above 60. Percentiles use nearest rank, then the checker takes the median across runs. The worst single gap is retained separately. A 340 ms recoil has few intervals and p95 can equal the maximum.

The provisional lab budgets are independent of production. At 1× and 4× respectively, the active, touch, recoil and fracture windows allow p95 draw and rAF timeline gaps of 33.5 and 50.5 ms. The median longest compositor and callback arrival gaps must stay within 100 and 150 ms. Cast onset budgets are 250 and 500 ms. A majority of trials must have draw opportunities in both recoil holds. With a parent, the identical touch window also fails if median draw p95 worsens by both 20% and 8 ms, or draw rate falls by both 15% and 5 draws/s. An absolute miss can occur in both revisions. Rerun noisy differences and compare the no-reset control before attributing them to recoil.

For a physical follow-up, replay all six gates and these five flips on a fixed-refresh lower-end Android handset and an iPhone. Record model, OS, browser, refresh setting, battery state and thermal conditions. Use Android frame timelines or iOS Instruments for presentation gaps and correlate the two recoil holds with a screen recording or high-speed camera. Keep these measurements separate from the headless trace.
