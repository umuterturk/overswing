# Decision-first onboarding preview

Base: 729ef18acc52ee4a1da20da72197491ae0ee4964. Opt-in only: `?opening=1&decision=1` (temporary session). Existing onboarding and all later campaign/Trials rules are unchanged. Run locally with npm ci && npm run dev.

## Gate 3 escape preview

Any first card leaves three playable cards beyond the limit. Flip crosses zero and pays 90 or 96 if banked. A return crossing reaches the 100-point target. Two mixed refills help players recover after ignoring the warning. The default lesson retains its original two Flips.

Both simulation scripts completed 30 seeds per policy, 1000 through 1029, for both the default and preview. All five policies cleared all three gates on every seed in both scripts. Full journey results follow. The earlier v3 figures below describe the previous preview.

| Policy | Mean moves | Mean snaps | Mean single-action turns |
| --- | ---: | ---: | ---: |
| Impatient | 22 | 2 | 7 |
| Exploration | 26.17 | 3.07 | 7.5 |
| Cautious | 22 | 1 | 7 |
| Risk-taker | 18 | 0 | 8 |
| Strategic | 19 | 0 | 7 |

The first two policies prioritize playing cards even when warned. Their higher snap counts show the cost of ignoring Flip. Completion alone cannot tell us whether a new player understands the cue.

## Element-by-element audit and change plan

| Existing element | Decision-first preview |
| --- | --- |
| Title-screen optional altar-card interaction, Play invitation and ignition | Keep existing first impression and artwork; no added tutorial text. |
| Goal spotlight (2s) | Keep: player knows the objective before learning controls. |
| Black/red banners (2s modal on first tap) | Shorten to Black moves left / Red moves right and 850ms; keep movement animation and physical direction, not arithmetic signs. |
| First two black and next two red cards | Keep controlled demonstration, both orders legal. |
| First crossing and return, named card and forced return | Ask to cross center, not which card. Allow mixed pair choices; provide actual recovery draws and delayed cues after eight seconds. |
| Position and pot feedback | Keep existing physical position and pot animation; explicitly explain why first crossing grows Swing. |
| Swing reveal and pause | Keep animated reveal, link crossing to payout and next decision; no extra modal. |
| Bank and goal | Keep forced Bank when target achieved, no tutorial farming. Gate 1 remains a short Swing lesson. |
| Gate 2 four-card hand | Both black and red cards selectable during setup, rather than decorative disabled cards; first Flip remains a guided demonstration. |
| Flip and Flip multiplier | Explain unknown draw and safe same-side growth, then allow a second Flip, card play or Bank. |
| Gate 3 two scripted Flips | Choose any black six or seven. Warn that the remaining cards will snap and suggest Flip. The first draw is a red nine. |
| Jackpot multiplication | Label factors, then show actual pot × combined multiplier = bankable points. |
| Gate 3 target 100 | Preserve. Below target, allow actual Bank or push decision; on goal force Bank. |
| Zero/Snap | Explain actual consequences on the board after a mistake; do not add a mandatory failure. |
| Gate passages, audio, art, results, rewards | Keep existing production assets and payouts. |
| Later heroes, relics, helpers, curses, economy | Out of scope; no changes. |

## Verification

Compare against the same baseline using five explicitly defined proxy policies: impatient commuter, story/exploration, cautious casual, risk-taker, strategic card gamer. The script measures actual engine actions; these are not human observations, do not assess art/audio, and cannot establish retention. Run npm test, npm run build, npm run verify and the simulator. Browser and small mobile viewport checks remain required, including all first-color overlays, decision hints, Jackpot breakdown, early Bank, retry, reload, and unchanged normal onboarding.

Acceptance: both colors clearly taught; real alternate actions after demonstration; no correct-card hint before independent attempt; meaningful below-goal Bank in Gate 3; forced Bank on goal; no changes after Level 1. Track completions, moves, snaps, forced actions and early banks by profile on matched seeds. Iterate on failed or overly long routes without adding more mandatory prompts.

## Measured engine-level iteration, 30 matched seeds per profile

These runs called the repository's real engine and opening-action filters (no DOM, journey transitions or retries). Each gate was seeded independently with `seed+100000*gateIndex`. Initial implementation v1 permitted choices but its recovery deck was too punitive. v2 made the follow-up pair in Gate 1 recoverable. v3 retains v2 recovery and a one-in-five seed branch for a possible third-Flip snap in Gate 3, preserving the risk demonstration. The production engine remains unchanged.

| Profile | Baseline completions | v1 completions | v3 completions | v3 mean moves | v3 mean snaps | v3 mean forced actions |
|---|---:|---:|---:|---:|---:|---:|
| Impatient commuter | 30/30 | 30/30 | 30/30 | 18 | 0 | 9 |
| Story/exploration | 30/30 | 30/30 | 29/30 | 19.70 | .27 | 9.50 |
| Cautious casual | 30/30 | 30/30 | 30/30 | 20 | 0 | 9 |
| Risk-taker | 30/30 | 12/30 | 30/30 | 19.40 | .20 | 10 |
| Strategic card gamer | 30/30 | 30/30 | 30/30 | 19 | 0 | 9 |

Baseline was 16 moves and 12 single-action turns for all five policies. v1 completed 132/150; v3 completed 149/150. The remaining failed exploration-policy route warrants browser/human observation, not a claim of perfect onboarding. These policies do not model real reading, abandonment, emotional engagement or audio. The impatient policy does not actually quit. Run `node scripts/simulate-decision-gates.mjs 30` to reproduce this gate-level comparison, and `node scripts/simulate-decision-onboarding.mjs 30` for full journey transitions/retries. The latter is a separate test and its figures may differ. Neither establishes retention or a human player rating.


### Full journey CI verification

The first branch CI run executed both simulators, all npm unit tests, release build and release verification successfully. The full journey (actual journey seed derivation and transitions, up to two retries) recorded 150/150 completions for both baseline and v3. Mean moves by profile in order: 18, 18.7, 20, 19.67, 19. Mean snaps: 0, 0.13, 0, 0.33, 0. Mean forced actions: 9, 9.5, 9, 10, 9. Gate-only and journey metrics differ because the seed derivation and retry behavior differ. The first mobile test reached the end of Gate 2 but waited for the Gate 1-style passage before the actual Gate 2 claim dialog; the test was corrected to exercise the actual transition. This does not constitute a successful full mobile pass until the rerun completes.
