# First-attempt campaign difficulty

> This benchmark covers the original 12 levels at commit `8d7dcd4`. See [the current 30-level report](premium-balance.md) for heroes, boss rules, persistent relics and challenges.

Run `node scripts/simulate-campaign.mjs 500 12001` for the full comparison. Append a level number and optionally a strategy name to inspect a subset. JSON lines include attempts reaching and clearing each gate, gates with a triggered relic, Royal summons and individual Wild uses.

Each percentage is the share of 500 runs that cleared all three gates on the first attempt. Each cell shows **unaided → equipped**. Both runs use the same starting seed. The 60,000 runs cover seeds 12001 through 12500. Small differences may be sampling noise. With 500 attempts per group the approximate 95% margin can reach 4.4 percentage points. These are automated strategies, not forecasts of player retention or human win rates.

| Level | Random | Flip-led | Cautious | Swing | Adaptive |
|---|---:|---:|---:|---:|---:|
| 1 | 15.2% → 15.2% | 90.8% → 90.8% | 99.2% → 99.2% | 100% → 100% | 100% → 100% |
| 2 | 0% → 0% | 80% → 80% | 64.4% → 64.4% | 88.4% → 88.4% | 95.8% → 95.8% |
| 3 | 0% → 0% | 67.4% → 70.8% | 65.4% → 68.8% | 85% → 85% | 96% → 98.4% |
| 4 | 0% → 0.2% | 62.6% → 63.8% | 75.2% → 78.4% | 88.2% → 91% | 98.4% → 98% |
| 5 | 0% → 0% | 55% → 56.8% | 32.6% → 33% | 79.4% → 80.6% | 92.2% → 93% |
| 6 | 0% → 0% | 36.8% → 49.4% | 8% → 17.2% | 70.2% → 79% | 77.2% → 90.4% |
| 7 | 0% → 0% | 27.8% → 39.6% | 20% → 29.2% | 64.8% → 80.4% | 83.6% → 91.2% |
| 8 | 0% → 0% | 21.6% → 34.6% | 20.8% → 35.4% | 70.4% → 78% | 90.4% → 94.4% |
| 9 | 0% → 0% | 14.8% → 30.4% | 0.4% → 5.2% | 55% → 77.2% | 75.4% → 93.6% |
| 10 | 0% → 0% | 15% → 28.8% | 1.4% → 6.6% | 47% → 74% | 65.4% → 89.4% |
| 11 | 0% → 0% | 3.8% → 14.8% | 0.8% → 5.6% | 41.8% → 67.8% | 77% → 90.6% |
| 12 | 0% → 0% | 1.6% → 12.6% | 1.2% → 12% | 27.4% → 57.6% | 48% → 74% |

## What the strategies measure

- **Random** samples legal actions including available consumables. It provides a control.
- **Flip-led** takes about half of available crossings and frequently flips. It usually banks at 260.
- **Cautious** banks at 120 or earlier near danger. Frequent banks shrink the hand and make this strategy especially vulnerable to taxes.
- **Swing** prioritizes large safe crossings and banks at 740.
- **Adaptive** looks for a second crossing in the visible hand, uses Scout information and avoids risky flips. It usually banks at 1,000.

The four deliberate strategies can bank earlier to meet the goal. They follow the actual engine through gate resolution. No policy reads the hidden deck order or buys Deck Reveal. Level 1 uses the tutorial restrictions.

The equipped group starts each level from the game's level preview. It claims introductory items, buys one offered relic per eligible gate when affordable and summons unlocked Royals. Deliberate strategies prefer Swing Coil, then Vault Seal, then Steady Hand, except for mandatory trials. They use Shield before risky flips, Shuffle on weak hands, and Polarity to create crossings. The random control also chooses relics at random. Preview inventory assumes one of each previously granted Wild is still available. Spending carries across gates but the next level is a fresh sample. Unaided runs omit all helpers, including trials, as a comparison. The results measure the combined loadout benefit and do not isolate individual items.

## Tuning decisions

Level 2 starts with both signs and a short favorable sequence fixed at deal time. Gates grow harder within every level. Smaller hands, FLIP caps, narrow limits and BANK taxes change what scores are achievable, so targets can fall between levels. Levels 7 and 8 ease the transition to tighter constraints. Level 12 combines all constraints, so each boss SNAP adds 35. This raised the equipped Swing strategy's final-level clear rate from 32.8% to 57.6% together with the revised targets.

## After-loss assistance

Run `node scripts/simulate-recovery.mjs 400 30001` to compare replaying the original deal with progressive assistance. Append a level number for a single level. The simulation forks each first loss into two runs with the same starting Gold, equipped Royals, unlocked items and decision seeds. Both can pay normal retry prices up to three times per gate. It uses all five strategies from the first-attempt benchmark with separate decision streams per gate and retry. The policies ignore visual hints. They never buy Deck Reveal or restart a level.

The validation set has 22,000 paired starts across levels 2–12, using separate seeds from tuning. Percentages are whole-level completion rates including runs that could not afford a retry. All first attempts are shared across the two variants.

| Strategy | First attempt | Original retries | Progressive retries |
|---|---:|---:|---:|
| Random | 0.0% | 0.4% | 0.4% |
| Flip | 43.3% | 84.5% | 90.8% |
| Cautious | 32.4% | 65.8% | 78.1% |
| Swing | 77.8% | 97.9% | 99.5% |
| Adaptive | 91.5% | 99.2% | 99.9% |

Levels 2–8 start helping after one loss. Levels 9–12 start after two. Tier one improves the initial sign mix and offers a hint after three idle seconds. Tier two adds a crossing preview and at least two safe opening FLIPs. Tiers three and four increase that prefix to four and five and add a pointer except on level 12. Tier four shortens the idle wait to two seconds. Safe prefixes assume consecutive FLIPs from zero. Longer baseline prefixes take priority.

At deal time, the game scores 2, 4, 10 or 16 candidate decks for crossing options, balanced groups and, at higher tiers, crossing pairs. No runtime bot simulation or card changes in response to player decisions are needed. A paid reveal carries to the new deal with its remaining cards refreshed. A deliberate Wild Shuffle still exchanges cards. Level restarts preserve failed gates independently, so the final tier is reachable even after paid retries run out. URL previews start clean. Restart carryover is covered by tests separately from the paid retry benchmark.
