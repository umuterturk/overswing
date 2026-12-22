// Static set membership shared by the scoring engine, draft and Codex.
export const builds=[
  ['The Oracle','jacks_lantern jackpot_spark heart_of_the_furnace','Scout the deck before you commit to a long streak of flips.'],
  ['Golden King','golden_idol compound_interest eternal_crown','Save your crown for the third bank.'],
  ['Void Walker','mirror_shard hollow_bell the_black_sun','Aim for zero, then set up a crossing.'],
  ['Court Assassin','queens_gambit twin_blades executioners_rhythm','Use the Queen to complete a chain of crossings.'],
  ['Risen Ash','ashen_remains vengeful_spirit phoenix_heart','After a snap, cross early to rebuild your swing.'],
  ['The High Wire','burning_fuse bloodlust devils_bargain','Build a flip streak inside a tighter limit.'],
  ['Safecracker','merchants_coin vault_seal smugglers_pocket','Make two early banks to protect your hand.'],
  ['Iron Choir','bone_collector steady_hand crimson_resonance','Steer for suit matches. Even discards can help.'],
  ['The Blood Court','royal_bloodline herald queens_gambit','Play your Royals early to strengthen later banks.'],
  ['Crossfire','swing_coil sharpened_edge twin_blades','Start a crossing chain from the rim.'],
  ['Second Burial','grave_robber vengeful_spirit steady_hand','Take back a card and steer into the next crossing.'],
  ['Event Horizon','philosophers_stone the_black_sun hollow_bell','Land on zero with a powerful multiplier, then cross.']
].map(([name,keys,hint])=>({name,ids:keys.split(' '),hint}));
