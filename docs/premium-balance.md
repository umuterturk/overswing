# Overswing campaign playtest with deterministic bots

Reproduce with `node scripts/simulate-premium.mjs 96 27001`. The report uses production journey actions and isolated fixtures. These are simulated decisions. No player analytics were used. A rate measured across 96 runs can have approximately ±10.0 percentage points of sampling uncertainty at 95% confidence near 50%.

Random samples legal moves. Flip favors blind draws, Cautious banks around 120, Swing favors long crossings and banks around 740, Adaptive seeks a follow-up crossing and banks around 1,000. Deliberate bots bank when the preview would reach the current goal, which a boss can still move. Drafts favor Duelist for Swing and Adaptive, Berserker for Flip, Treasurer for Cautious, then rarity. Random picks uniformly. See `scripts/strategies.mjs` for card decisions.

## Three-gate first attempts

Warden is the default hero. Each cell shows the percentage of 96 preview runs clearing all three gates without a retry. Each new level gets its expected free Royals and stocked introductory tactics. No early Royal purchases or paid rerolls. The last column counts boss victories out of boss attempts for Adaptive.

| Level | random | flip | cautious | swing | adaptive | Adaptive boss |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 17.7% | 87.5% | 97.9% | 100.0% | 100.0% | 96/96 |
| 2 | 0.0% | 87.5% | 77.1% | 90.6% | 99.0% | 95/95 |
| 3 | 0.0% | 76.0% | 86.5% | 87.5% | 95.8% | 92/94 |
| 4 | 0.0% | 79.2% | 89.6% | 90.6% | 99.0% | 95/95 |
| 5 | 0.0% | 79.2% | 60.4% | 85.4% | 96.9% | 93/96 |
| 6 | 0.0% | 64.6% | 25.0% | 85.4% | 94.8% | 91/96 |
| 7 | 0.0% | 70.8% | 71.9% | 94.8% | 99.0% | 95/96 |
| 8 | 0.0% | 52.1% | 53.1% | 82.3% | 99.0% | 95/96 |
| 9 | 0.0% | 66.7% | 26.0% | 90.6% | 97.9% | 94/96 |
| 10 | 0.0% | 54.2% | 16.7% | 79.2% | 93.8% | 90/95 |
| 11 | 0.0% | 44.8% | 37.5% | 89.6% | 100.0% | 96/96 |
| 12 | 0.0% | 51.0% | 22.9% | 84.4% | 96.9% | 93/95 |
| 13 | 0.0% | 59.4% | 34.4% | 87.5% | 99.0% | 95/96 |
| 14 | 0.0% | 42.7% | 9.4% | 79.2% | 95.8% | 92/96 |
| 15 | 0.0% | 59.4% | 40.6% | 87.5% | 95.8% | 92/95 |
| 16 | 0.0% | 56.3% | 20.8% | 83.3% | 89.6% | 86/91 |
| 17 | 0.0% | 59.4% | 18.8% | 83.3% | 95.8% | 92/96 |
| 18 | 0.0% | 41.7% | 25.0% | 83.3% | 95.8% | 92/95 |
| 19 | 0.0% | 34.4% | 5.2% | 71.9% | 87.5% | 84/91 |
| 20 | 0.0% | 53.1% | 8.3% | 79.2% | 95.8% | 92/95 |
| 21 | 0.0% | 52.1% | 33.3% | 86.5% | 97.9% | 94/94 |
| 22 | 0.0% | 49.0% | 8.3% | 71.9% | 87.5% | 84/91 |
| 23 | 0.0% | 52.1% | 33.3% | 86.5% | 97.9% | 94/95 |
| 24 | 0.0% | 29.2% | 12.5% | 76.0% | 95.8% | 92/95 |
| 25 | 0.0% | 39.6% | 10.4% | 78.1% | 94.8% | 91/93 |
| 26 | 0.0% | 33.3% | 10.4% | 85.4% | 96.9% | 93/95 |
| 27 | 0.0% | 46.9% | 14.6% | 78.1% | 88.5% | 85/91 |
| 28 | 0.0% | 15.6% | 2.1% | 62.5% | 83.3% | 80/90 |
| 29 | 0.0% | 46.9% | 15.6% | 76.0% | 90.6% | 87/93 |
| 30 | 0.0% | 19.8% | 2.1% | 63.5% | 86.5% | 83/93 |

## Controlled boss encounters

The table reports median banked scores and clear rates. The same seeds and Adaptive policy face the final boss with all Royals and no tactics. The bot plays the whole deck or until the engine ends the gate. Each hand-picked build starts fully equipped to isolate its effects independent of draft rarity. The last row replaces low-value plays with intentional exact-zero landings when a follow-up crossing is visible in hand. The fixed policy can undervalue specialized builds.

| Build | Relics | Warden median | Oracle median | Reaper median | Warden clears | Oracle clears | Reaper clears |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bare | None | 1707.5 | 1705.5 | 1734.5 | 76.0% | 68.8% | 66.7% |
| Berserker | BLOODLUST, BURNING FUSE, HEART OF THE FURNACE | 1718.5 | 1729.5 | 1750.5 | 77.1% | 68.8% | 69.8% |
| Duelist | TWIN BLADES, SHARPENED EDGE, EXECUTIONER’S RHYTHM | 1901 | 1851 | 1871.5 | 91.7% | 82.3% | 84.4% |
| Treasurer | VAULT SEAL, COMPOUND INTEREST, GOLDEN IDOL | 1834.5 | 1852.5 | 1881.5 | 83.3% | 83.3% | 82.3% |
| Necromancer | ASHEN REMAINS, VENGEFUL SPIRIT, PHOENIX HEART | 1779.5 | 1765 | 1795.5 | 79.2% | 75.0% | 78.1% |
| Royalist | HERALD, ETERNAL CROWN, ROYAL BLOODLINE | 1838 | 1889 | 1845.5 | 82.3% | 80.2% | 83.3% |
| Alchemist | HOLLOW BELL, PHILOSOPHER’S STONE, THE BLACK SUN | 1758 | 1726 | 1779 | 83.3% | 74.0% | 77.1% |
| Alchemist with setup | HOLLOW BELL, PHILOSOPHER’S STONE, THE BLACK SUN | 1761.5 | 1746 | 1815.5 | 82.3% | 76.0% | 77.1% |

## Persistent economy

Each policy uses Warden and starts after the scripted opening. It buys early Royals when it can keep 1,500 Gold, pays for retries while affordable and restarts a failed level up to five times. Reroll users refresh once when no focused relic is offered and they can retain 1,500 Gold. Totals include failed campaigns. Each wallet median includes only runs that reached that checkpoint. No extra tactics or deck reveals are bought. Median plays counts card actions, BANK, SUMMON and tactic plays from level 2 onward for finishers, including their retries.

| Style | Rerolls | Finishes | Mean last level reached | Mean summon fees | Mean retry spend | Mean refresh spend | Median after L12 | Median final Gold | Median plays |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| adaptive | No | 96/96 | 30.0 | 13752.9 | 5412.2 | 0.0 | 15419 | 78351 | 1812.5 |
| adaptive | Yes | 96/96 | 30.0 | 13605.2 | 5146.4 | 6726.8 | 13636 | 71745 | 1786 |
| swing | No | 96/96 | 30.0 | 13544.5 | 11740.3 | 0.0 | 13462 | 68803.5 | 2159.5 |
| swing | Yes | 96/96 | 30.0 | 13406.8 | 10923.2 | 6737.1 | 11744.5 | 62924 | 2126.5 |
| flip | No | 95/96 | 30.0 | 13389.6 | 53021.7 | 0.0 | 8675 | 27902 | 4001 |
| flip | Yes | 96/96 | 30.0 | 13186.7 | 52411.4 | 6690.9 | 9395 | 25545.5 | 3939.5 |
| cautious | No | 6/96 | 24.4 | 10110.2 | 87890.0 | 0.0 | 7145 | 4303 | 8821 |
| cautious | Yes | 5/96 | 24.3 | 9781.0 | 83564.3 | 4624.6 | 7266 | 2862 | 9661 |

## Challenges

Simulated 96 consecutive UTC dailies from 2026-12-22 and 96 Warden endless runs. No paid retries. Endless tests stop at the first missed gate or ten completed waves. Each result was checked for a correct local record, an unchanged campaign wallet, tactics inventory and cleared level list. Endless bots keep their six relics.

| Style | Daily clears | Median endless gates | Endless best gates | Six relics reached |
| --- | --- | --- | --- | --- |
| flip | 53.1% | 9.5 | 18 | 84.4% |
| swing | 87.5% | 17 | 29 | 93.8% |
| adaptive | 95.8% | 20 | 30 | 95.8% |

## Three-relic compatibility sweep

Tested all 4060 distinct triples including 3680 with at most one Epic. Each triple saw one final boss seed per policy for 20300 total encounters. Every gate resolved with a nonnegative safe integer score and conserved all 43 cards. The engine recorded triggers for 30 of 30 relics. The maximum was 2788. This smoke test exercises even combinations excluded from campaign drafts. Five observations per triple cannot rank or establish balance.

## Codex discoverability

Each target uses 768 shared seeds at level 30 with every Royal equipped. The selector takes the first matching offer and refreshes only when no match is present. These probabilities assume the player reaches all three drafts with 10,000 starting Gold. The probe isolates offers and skips card play. A campaign can grant many chances to discover the same trio.

| Target | No refresh | Up to two per gate |
| --- | --- | --- |
| The Oracle | 4.8% | 44.9% |
| Golden King | 1.0% | 13.9% |
| Void Walker | 10.5% | 87.6% |
| Court Assassin | 0.4% | 14.5% |
| Risen Ash | 2.0% | 43.6% |
| The High Wire | 6.8% | 62.2% |
| Safecracker | 18.0% | 87.8% |
| Iron Choir | 7.8% | 71.0% |
| The Blood Court | 1.6% | 49.3% |
| Crossfire | 6.9% | 70.7% |
| Second Burial | 4.3% | 38.0% |
| Event Horizon | 2.9% | 71.5% |
