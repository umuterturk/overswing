# Overswing — The Last Flame

[Play Overswing](https://umuterturk.github.io/overswing/) · [Try the final chapter without changing your save](https://umuterturk.github.io/overswing/?showcase=30)

Your village has one live coal. Follow the pipes to the Pendulum King and bring the fire home before breakfast.

Flip a hidden card or steer with one from your hand. Cross zero to build a multiplier. Landing on zero resets the multiplier, and going past the limit costs your pot. Banking secures your points but usually takes a hand slot. Once you reach the goal, you can leave the gate or risk another pot for more gold.

## Play

- **Campaign** has five chapters of six rivals each. Clear three gates per level. Revisit completed chapters through the book above the current rival.
- **Heroes** unlock as the campaign advances. The Warden protects a hand slot, the Oracle scouts upcoming flips, and the Reaper rewards crossings from the edge.
- **Relics** start at level 3. A pick costs nothing and lasts through the boss. Rerolls spend earned gold. Tap your build during play for effects and charges.
- **Codex** records relics and twelve named sets. Its Cards tab offers permanent cosmetic finishes, including First Dawn for clearing level 30.
- **Trials** use a separate purse and inventory. The UTC daily deal is shared and repeatable. Endless carries your build across waves and lets you swap one relic at six slots. Records are local to the browser.

The game runs in portrait mode and works offline after the first complete load and service worker installation. Your saves and unlocks stay in this browser. Clearing site data removes them. There are no ads or real-money transactions.

## Development

Use Node.js 22. Run `npm ci`, then `npm run dev`.

- `npm test` runs the automated game tests.
- `npm run build` bundles the game and creates the offline cache.
- `npm run verify` checks the release files and cache budget.
- `CHROME_PATH=/path/to/chrome node scripts/verify-mobile.mjs` serves the build locally and checks touch flows, offline reload and progress at three phone sizes.
- `node scripts/simulate-premium.mjs 96 27001` reproduces the [balance report](docs/premium-balance.md). Bot outcomes are simulation results. Prices for cosmetic finishes are excluded from the model.

For QA, `?showcase=30` opens a temporary, unsaved campaign at level 30. `?story=30` previews the ending. **The existing `?level=X` debug link permanently replaces local progress.** Only use it on a test profile.

GitHub Actions publishes the verified build to GitHub Pages on changes to main. Originally developed in [Card Game Lab](https://github.com/umuterturk/card-game-lab/tree/1ca6286d0fe4acdae5174dc4cbc6e7ead41e4303).
