# Overswing — The Last Flame

[Play Overswing](https://umuterturk.github.io/overswing/)

Push your luck at each gate, collect gold and choose relics for the journey. Progress is stored in your browser. After the first successful online load and service worker installation, the game can launch offline.

## Development

Use Node.js 22 and run `npm ci` followed by `npm run dev`. The root URL opens the full game directly.

- `npm test` runs the game tests.
- `npm run build` generates the icons, bundles the game and creates the offline cache manifest.
- `npm run verify` checks the contents of the production build.
- `npm run preview` serves that build locally.

GitHub Actions publishes `dist/` to GitHub Pages after validation on main.

Originally developed in [Card Game Lab](https://github.com/umuterturk/card-game-lab/tree/1ca6286d0fe4acdae5174dc4cbc6e7ead41e4303). This repository contains its own source and assets. Existing browser save keys are preserved.
