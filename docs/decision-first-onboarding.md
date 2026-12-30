# Decision-first onboarding preview

Base: 729ef18acc52ee4a1da20da72197491ae0ee4964. Opt-in only: `?opening=1&decision=1` (temporary session). Existing onboarding and all later campaign/Trials rules are unchanged. Run locally with npm ci && npm run dev.

## Element-by-element audit and change plan

| Existing element | Decision-first preview |
| --- | --- |
| Goal spotlight (2s) | Keep: player knows the objective before learning controls. |
| Black/red banners (2s modal on first tap) | Shorten to Black moves left / Red moves right and 850ms; keep movement animation and physical direction, not arithmetic signs. |
| First two black and next two red cards | Keep controlled demonstration, both orders legal. |
| First crossing and return, named card and forced return | Ask to cross center, not which card. Allow mixed pair choices; provide actual recovery draws and delayed cues after eight seconds. |
| Position and pot feedback | Keep existing physical position and pot animation; explicitly explain why first crossing grows Swing. |
| Swing reveal and pause | Keep animated reveal, link crossing to payout and next decision; no extra modal. |
| Bank and goal | Keep forced Bank when target achieved, no tutorial farming. Gate 1 remains a short Swing lesson. |
| Gate 2 four-card hand | Both black and red cards selectable during setup, rather than decorative disabled cards; first Flip remains a guided demonstration. |
| Flip and Flip multiplier | Explain unknown draw and safe same-side growth, then allow a second Flip, card play or Bank. |
| Gate 3 two scripted Flips | Keep first demonstration of Jackpot; say it happened by chance, not a guaranteed effect. |
| Jackpot multiplication | Label factors, then show actual pot × combined multiplier = bankable points. |
| Gate 3 target 100 | Preserve. Below target, allow actual Bank or push decision; on goal force Bank. |
| Zero/Snap | Explain actual consequences on the board after a mistake; do not add a mandatory failure. |
| Gate passages, audio, art, results, rewards | Keep existing production assets and payouts. |
| Later heroes, relics, helpers, curses, economy | Out of scope; no changes. |

## Verification

Compare against the same baseline using five explicitly defined proxy policies: impatient commuter, story/exploration, cautious casual, risk-taker, strategic card gamer. The script measures actual engine actions; these are not human observations, do not assess art/audio, and cannot establish retention. Run npm test, npm run build, npm run verify and the simulator. Browser and small mobile viewport checks remain required, including all first-color overlays, decision hints, Jackpot breakdown, early Bank, retry, reload, and unchanged normal onboarding.

Acceptance: both colors clearly taught; real alternate actions after demonstration; no correct-card hint before independent attempt; meaningful below-goal Bank in Gate 3; forced Bank on goal; no changes after Level 1. Track completions, moves, snaps, forced actions and early banks by profile on matched seeds. Iterate on failed or overly long routes without adding more mandatory prompts.