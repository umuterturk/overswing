# Three Crowns campaign balance

## Results

We compared the original campaign at bbabbe8, the initial scoring proposal, the refined release and a second policy on the release. Each group started 320 campaigns using the same 64 seeds per play style. Three original Patient campaigns exhausted their attempts. Every player finished in the other groups.

The table compares the **initial proposal → release** at level 30. First try requires clearing all three gates without a defeat. Actions count card plays, BANK, FLIP, Summon, Wild and Mirror moves across all attempts. The 90th percentile shows the cost of a rough run. Wallet figures are medians on completion.

| Style | First try | Mean actions | 90th percentile | Gold remaining |
| --- | ---: | ---: | ---: | ---: |
| Patient | 9.4% → 35.9% | 249 → 175 | 411 → 281 | 33,690 |
| Flipper | 12.5% → 25.0% | 202 → 156 | 357 → 271 | 3,226 |
| Royalist | 50.0% → 54.7% | 118 → 115 | 219 → 232 | 3,772 |
| Adaptive | 73.4% → 78.1% | 79 → 75 | 153 → 148 | 33,974 |
| Saver | 65.6% → 68.8% | 100 → 96 | 215 → 208 | 111,175 |

The original campaign averaged 757 actions for the 63 Patient players reaching level 30. The same 63 players averaged 174 with the release. Flipper fell from 320 to 156 over all 64 seeds. The release resolves the worst repeated failures while keeping the final wall contractions, curses and first-attempt targets of the proposal.

**Risk to monitor.** Six Flippers finished below 2,000 gold, compared with four in the proposal and two in the original. Four Royalists finished below 2,000, up from three, and their 90th percentile rose despite a better average. Savers retained over 100,000 median gold. Monitor voluntary spending, exits after losses and the choice to retry before adjusting prices.

## Power, goals and learning

Power is the mean of each player's single largest BANK on their first boss attempt. Goal is the median opening boss target before hero, boss and SNAP adjustments. Power measures a single play. A gate can take multiple BANKs.

| Level | Original power | Release power | Original goal | Release goal |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 645 | 645 | 950 | 950 |
| 6 | 804 | 891 | 1,300 | 1,385 |
| 10 | 839 | 1,212 | 1,520 | 2,014 |
| 15 | 821 | 1,799 | 1,470 | 2,720 |
| 16 | 810 | 1,860 | 1,550 | 3,170 |
| 20 | 845 | 2,023 | 1,620 | 3,413 |
| 24 | 737 | 1,470 | 1,320 | 2,400 |
| 28 | 712 | 1,536 | 1,362 | 2,726 |
| 30 | 761 | 1,723 | 1,387 | 2,538 |

Power still peaks earlier than the finale. Closing walls reward shorter deposits. The level 30 mean rose from 1,595 in the initial proposal to 1,723 in the release.

The informed policy uses already observed Royal order to delay some King summons and prioritizes visible three-relic finishers. It has no hidden deck access. These two changes together took level 16–30 first-try clears from 66.1% to 71.6%. At level 30 the count rose from 168 to 198 out of 320, and mean actions fell from 124 to 102. This measures the opportunity for better play. Human discovery, frustration, replay and retention remain unmeasured.

[All 600 style, level and comparison rows](three-crowns-levels.csv) include entry counts, clears, actions, boss power, targets and wallet outcomes. The low-wallet threshold is strictly below 2,000 on a win.

## Rules

- New campaign attempts from level 6 use version 1. Old saves finish their current level under the old rules. Training, levels 1–5, Daily Trial and Endless keep their original scoring. Three Crowns rotates the three puzzle deals at UTC midnight and stores its best scores separately.
- Every equipped family can fire once per BANK. Two crossings activate Duelist, two safe FLIPs activate Berserker and a second qualifying deposit activates Treasurer. A recovery, zero or suit match, or a correctly played Royal activates the other families. The bonus above ×1 grows from 10% of full strength at level 6 to full strength at 15.
- The Jack rewards taking its shown FLIP safely. The Queen rewards crossing back in the same pot. The King rewards banking a full Crown. A complete relic set adds a factor when a family fires. Round the combined score once before flat awards.
- From level 12, each third deposit worth at least 60 ordinary after-tax gold earns 250 points, or 450 with Treasurer. From level 24, Gate III adds 100 more, rising to 300 at level 30. Starting at level 24, Berserker also awards 90 for two safe FLIPs with a qualifying deposit, 120 at the boss and 260 at the final boss. Small deposits never advance the seals.
- Only ordinary earnings fund the wallet on victory, less fees. Prices retain the ordinary goal as their basis. From level 16, losses 1, 2 and 4 cap the pre-scaling target at 90%, 77% and 68% of the ordinary goal. Existing easier recovery still applies. No play style is detected at runtime.
- The Codex records best actual BANKs for 12 sets. Winning a boss with all hero charges used earns one of nine chapter marks. Records and marks have no scoring effect.

## Reproduction

Tuning used seeds 701–780. Evaluation used 1801–1864. The original and release use the same play styles, inventory, shop policies and up to ten starts per level plus affordable retries. Each simulated player keeps their policy across all 30 levels and finishes a qualified gate immediately. Menu actions do not count. The release recorded 890,151 moves including 122,705 BANKs and 82,169 summons. The simulator checked BANK previews, gold and Wild inventory against the game engine. All 30 relics triggered across the release campaigns.

Run these commands from the repository root with dependencies installed. Each invocation emits JSON Lines. The proposal column is preserved from the earlier scoring experiment, before the two late awards.

```sh
for style in Patient Flipper Royalist Adaptive Saver
do
  node scripts/simulate-curses.mjs "$style" 64 1801 live legacy > "/tmp/$style-legacy.jsonl"
  node scripts/simulate-curses.mjs "$style" 64 1801 live > "/tmp/$style-release.jsonl"
  node scripts/simulate-curses.mjs "$style" 64 1801 live informed > "/tmp/$style-informed.jsonl"
done
node scripts/simulate-premium.mjs 2 26001 triples
npm test
npm run build
npm run verify
```

The compatibility sweep resolved 20,300 fights across 4,060 distinct triples, including sets unavailable through the draft. Every fight conserved all 43 cards. This is a compatibility check with five samples per triple.

Mobile checks used WebKitGTK with touch events and simulated phone viewports from 320×568 through 430×932. Coverage included 90 level and gate renders, onboarding, legacy saves, reduced motion, King timing, third deposits, safe FLIPs, closing walls, SNAP, fee settlement, retries, Codex and all three puzzles. Physical iOS and Android devices and speaker playback were outside this test.
