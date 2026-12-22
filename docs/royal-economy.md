# Royal prices and gate winnings

The Scout is free after Level 5. Early access to the Mirror costs 7,000 Gold starting at Level 6. The Melting Crown costs 13,000 starting at Level 9. Clearing Levels 8 and 11 still grants the respective cards for free. Existing purchases stay owned.

Each gate attempt has three summon prices in order, regardless of rank. They cost 0, 75 and 125 Gold. A wallet below 2,000 at the time of a summon waives that fee. Later spending never changes a previous quote. A carry is not a summon.

Gate qualification uses the full banked score. A successful gate deposits the score less accepted fees in one transaction. A score of 720 with three full-price summons therefore qualifies against a target of 720 and deposits 520. Failed gates and exits before qualification pay nothing and incur no summon fees. A retry resets the summon sequence. Leaving after qualification still settles the secured gate.

## Original 12-level simulation

> These results predate free relic drafts. The [current campaign simulation](premium-balance.md#persistent-economy) includes earnings, fees, retries and rerolls through level 30.

Run `node scripts/simulate-economy.mjs 500`. For the baseline, run the same script with the game code from commit `6439886`. The unprotected comparison uses the new prices and sets SUMMON_PROTECTION to zero in an isolated copy.

Each variant uses 500 matched seeds per strategy from Level 2 through 12, starting with 690 Gold after the scripted introduction. Bots take available summons, finish at target, use available tactics, buy preferred relics and retry when affordable. They purchase early access when they can retain 1,500 Gold. They make up to six runs per level, including paid retries within each run. They do not buy additional tactics or deck reveals. Median ending balances include finishers only.

| Strategy | Old clears | New without protection | New protected | Old median Gold | Protected median Gold |
|---|---:|---:|---:|---:|---:|
| Adaptive | 500 | 500 | 500 | 14,452.5 | 9,945 |
| Swing | 500 | 500 | 500 | 12,023.5 | 8,264.5 |
| Flip | 499 | 494 | 497 | 7,319 | 6,926 |
| Cautious | 234 | 183 | 211 | 2,964.5 | 2,813 |

These are bot outcomes. Watch cautious players' progression and early King purchases in playtesting. Flip-heavy bots buying the King before the free reward fell from 228 of 500 to 77 of 500. The model assumes bots keep summoning regardless of price.
