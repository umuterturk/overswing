# Overswing — The Last Flame

[Play Overswing](https://umuterturk.github.io/overswing/) · [Preview Burn at −5 with just the 5♥](https://umuterturk.github.io/overswing/?showcase=2&burn=1) · [Try the final chapter without changing your save](https://umuterturk.github.io/overswing/?showcase=30)

Your village has one live coal. Follow the pipes to the Pendulum King and bring the fire home before breakfast.

Flip a hidden card or steer with one from your hand. Cross zero to build a multiplier. Landing on zero resets the multiplier, and going past the limit costs your pot. Banking secures your points but usually takes a hand slot. Once you reach the goal, you can leave the gate or risk another pot for more gold.

## Overswing quick links

| Open | Links |
| --- | --- |
| Game | [Play](https://umuterturk.github.io/overswing/) · [Play with DEV enabled](https://umuterturk.github.io/overswing/?debug=1) |
| First play | [Replay all three opening gates without changing your save](https://umuterturk.github.io/overswing/?opening=1) |
| Boss cards | [Cinder Wraith](https://umuterturk.github.io/overswing/?showcase=2&boss=1) · [The Ringer](https://umuterturk.github.io/overswing/?showcase=15&boss=1) · [Red Usurper](https://umuterturk.github.io/overswing/?showcase=29&boss=1) · [Pendulum King](https://umuterturk.github.io/overswing/?showcase=30&boss=1) |
| Trials | [Two modes at Level 13](https://umuterturk.github.io/overswing/?showcase=13&trials=1) · [All three modes](https://umuterturk.github.io/overswing/?showcase=29&trials=1) |
| Story previews | [Prologue](https://umuterturk.github.io/overswing/?story=1) · [Two loaves](https://umuterturk.github.io/overswing/?story=6) · [The first thief](https://umuterturk.github.io/overswing/?story=12) · [A knock from home](https://umuterturk.github.io/overswing/?story=18) · [The counterweight](https://umuterturk.github.io/overswing/?story=24) · [One last swing and Breakfast](https://umuterturk.github.io/overswing/?story=30) |
| Linn and the campaign map | [Follow the fire to Level 2](https://umuterturk.github.io/overswing/?showcase=1&result=won) · [Breakfast and the completed map](https://umuterturk.github.io/overswing/?showcase=30&result=won) |
| Map progression | [Level 3 to 4](https://umuterturk.github.io/overswing/?showcase=3&result=won) · [Cross into the Furnace](https://umuterturk.github.io/overswing/?showcase=6&result=won) |
| Boss entrances | [Level 5](https://umuterturk.github.io/overswing/?showcase=4&result=won) · [Level 10](https://umuterturk.github.io/overswing/?showcase=9&result=won) · [Level 15](https://umuterturk.github.io/overswing/?showcase=14&result=won) · [Level 20](https://umuterturk.github.io/overswing/?showcase=19&result=won) · [Level 25](https://umuterturk.github.io/overswing/?showcase=24&result=won) · [Level 30](https://umuterturk.github.io/overswing/?showcase=29&result=won) |
| Developer Studio | [Animation gallery](https://umuterturk.github.io/overswing/?debug=animations) · [Progression simulator](https://umuterturk.github.io/overswing/?debug=progression) |
| Heroes | [Warden](https://umuterturk.github.io/overswing/?debug=animations&play=warden) · [Oracle](https://umuterturk.github.io/overswing/?debug=animations&play=oracle) · [Reaper](https://umuterturk.github.io/overswing/?debug=animations&play=reaper) |
| Other reveals | [The Last Flame](https://umuterturk.github.io/overswing/?debug=animations&play=ignition) · [Jack](https://umuterturk.github.io/overswing/?debug=animations&play=J) · [Endless](https://umuterturk.github.io/overswing/?debug=animations&play=endless) · [One Flame Remains](https://umuterturk.github.io/overswing/?debug=animations&play=crown) · [First Dawn](https://umuterturk.github.io/overswing/?debug=animations&play=dawn) |

All DEV and reveal links use a temporary save. See [Developer Studio](#developer-studio) for playback controls and [the original implementation](https://github.com/umuterturk/overswing/commit/a401fe210db79c24672682f6981cec28eda30093) for the release history.

## Play

- **Audio** starts on your first tap and resumes on the next tap after you return from another app. Music and effects have separate volume controls. If a download stalls, open **Settings** and tap **Restart Audio** to retry without losing your game.
- **Campaign** has five chapters of six rivals each. Clear three gates per level. Revisit completed chapters through the book above the current rival.
- **After a win**, the map marks your victory and fire travels along the pipe to the next rival. Tap to speed up the count or skip the transition. The scroll beside the sound control reopens **Run Summary** until you start another run or reload. Replays return to your current campaign position. You choose when to start the next level and pay any hero fee.
- **Boss cards** open when you tap a portrait or a cleared level on the map. Read the story, start the fight, or close the card to keep browsing. On the map, **Continue Campaign** starts the next level directly. **Resume Campaign** returns to a paused run. Add `&boss=1` to any `?showcase=N` link for a preview with a temporary save.
- **Story** begins after the first victory. Each win reveals one line. On clearing levels 1, 6, 12, 18, 24 and 30 for the first time, an illustrated scene follows the gold count. After the prologue, tap **Follow the Fire** to watch the ember travel from Linn’s oven to the map and light the pipe to Level 2. Tap during the transition to skip it. **Return Home** brings you back to the completed map after breakfast. The chapter book keeps the scenes and the journal. On a direct preview link, tap Replay to start the scene with sound using your saved settings. Previews leave campaign progress untouched.
- **Heroes** unlock as the campaign advances. The Warden protects a hand slot, the Oracle scouts upcoming flips, and the Reaper rewards crossings from the edge.
- **Burn** unlocks at level 2. Remove one ordinary card without moving the pendulum or losing your pot or multipliers. Burning the last ordinary card triggers the usual refill. You can Burn once per gate, including retries. Each use in the same level run costs 50 more gold (50, 100, 150). Skipping a gate keeps the price the same.
- **Relics** start at level 3. A pick costs nothing and lasts through the boss. Rerolls spend earned gold. Tap your build during play for effects and charges.
- **Codex** records relics and twelve named sets. Its Cards tab offers permanent cosmetic finishes, including First Dawn for clearing level 30.
- **Trials** use a separate purse and inventory. Three Crowns gives you up to three moves and one Bank. In Daily Trial everyone plays the same three gates as the Warden, with a new deal at midnight UTC. Endless carries your build across waves and lets you swap one relic at six slots. Records are local to the browser.

## Install and play offline

Open the game online and tap the gear. You can play while the browser saves about 25 MiB of game files, including all 30 levels, Trials, story scenes and sound. Wait for **Ready to play offline** before disconnecting. A home screen icon is optional.

- **Android and desktop** — Tap **Install** in Settings when offered, or use the browser’s install menu.
- **iPhone and iPad** — In Safari, tap **Share → Add to Home Screen**. Launch the installed app online once and check its own offline status.
- **Interrupted download** — Reconnect or tap **Retry** in Settings. Completed files are reused. Check available storage if the download still fails.
- **Update ready** — Close all open Overswing windows and tabs, then reopen the game. Updates wait for the current game to close.

Saves and unlocks are local to the browser or installed app. They can be separate and do not sync between devices. Clearing site data removes them. There are no ads or real-money transactions.

## Development

Use Node.js 22. Run `npm ci`, then `npm run dev`.

- `npm test` runs the automated game tests.
- `npm run build` bundles the game and generates the service worker from the exact release files. Use the production build on localhost or HTTPS for offline tests. The development server skips registration.
- `npm run verify` checks the install manifest, every cached file and its digest, and the artwork and package sizes.
- `CHROME_PATH=/path/to/chrome npm run verify:offline` exercises interrupted downloads, offline play after shutting down the server, saved progress, audio, missing-file recovery and updates at the GitHub Pages subpath.
- `CHROME_PATH=/path/to/chrome node scripts/verify-burn.mjs` checks Burn at four phone sizes against a release served on port 4173.
- `CHROME_PATH=/path/to/chrome node scripts/verify-mobile.mjs` serves the build locally and checks touch flows, offline reload and progress at three phone sizes.
- `CHROME_PATH=/path/to/chrome node scripts/verify-audio-unlock.mjs` measures music and effects after the first mobile tap, a focus change and a restart with stalled downloads. It also checks that a muted game stays silent.
- `CHROME_PATH=/path/to/chrome node scripts/verify-progression.mjs` checks the victory sequence, all six boss entrances, chapter changes, skipping, replay and manual starts.
- `CHROME_PATH=/path/to/chrome node scripts/verify-story-flow.mjs` checks story timing, touch targets, the score and sound effects, skipping, unlocks, offline playback and recovery after a reload.
- `CHROME_PATH=/path/to/chrome node scripts/verify-trials.mjs` checks Trials on three phone sizes, including touch input, records, animation and reduced motion.
- `CHROME_PATH=/path/to/chrome node scripts/verify-boss-cards.mjs` checks all 30 boss cards at three phone sizes, including offline access, hero fees, replay and paused runs.
- `node scripts/simulate-premium.mjs 96 27001` reproduces the [balance report](docs/premium-balance.md). Bot outcomes are simulation results. Prices for cosmetic finishes are excluded from the model.

For QA, `?showcase=30` opens a temporary, unsaved campaign at level 30. `?story=30` previews the ending. **The existing `?level=X` debug link permanently replaces local progress.** Only use it on a test profile.

GitHub Actions publishes the verified build to GitHub Pages on changes to main. Originally developed in [Card Game Lab](https://github.com/umuterturk/card-game-lab/tree/1ca6286d0fe4acdae5174dc4cbc6e7ead41e4303).

## Developer Studio

The [animation gallery](https://umuterturk.github.io/overswing/?debug=animations) and
[progression simulator](https://umuterturk.github.io/overswing/?debug=progression) run in memory.
Reload to discard the session. Open [the game with DEV enabled](https://umuterturk.github.io/overswing/?debug=1)
to begin with a blank profile. Debug mode takes precedence over a level reset.
Ordinary standalone `?level=X` links still replace campaign progress.

- Tap an illustration to inspect the production reveal. Share its ID as
  [a direct link](https://umuterturk.github.io/overswing/?debug=animations&play=oracle).
  The timeline and frame steps sample the same motion at 1/60 second intervals.
  Clean hides the panel until the next tap. Audio on mobile can require a tap and Replay.
- Live takes you through a playable milestone. For hero unlocks, advance from victory.
  Relic and seal fixtures prepare the offer so the indicated pick is guaranteed.
  Gate, bank, loss and ambient previews run on the actual game clock.
- Progression can create a map, start a level with its introductions, or jump to a gate with
  a custom loadout. Victory and loss use synthetic results. Resetting a reveal flag leaves
  inventory and campaign rewards intact. Choosing another fixture starts a new temporary profile.
- FPS estimates dropped frames against 60 Hz. Image memory estimates decoded HTML images at four
  bytes per pixel. CSS backgrounds, SVG resources, GPU allocations and audio are outside this estimate.
- Run `npm test`, `npm run build`, `npm run verify` and
  `CHROME_PATH=/path/to/chrome node scripts/verify-mobile.mjs` for release checks.

Campaign unlocks follow the highest unlocked level, including on replays.
Codex opens at 3, Heroes at 5, Market at 6, the chapter book at 7, Sets at 9,
card finishes at 12, Daily at 13 and Endless at 19. The last finish is concealed
until the final chapter and earned on completing level 30.
