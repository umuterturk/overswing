const CATEGORIES={
  berserker:'risk',duelist:'control',treasurer:'bank',necromancer:'recovery',
  royalist:'royal',alchemist:'alchemy'
};
function relic(archetype,id,title,level,rarity,symbol,description,extra={}){
  return {id,title,level,rarity,archetype,symbol,description,
    category:CATEGORIES[archetype],effect:id,...extra};
}
// Data-only journey pack. New encounters/relics should not change the run coordinator.
export const LAST_FLAME={
  id:'last_flame_v1',version:1,title:'THE LAST FLAME',
  subtitle:'Carry the last ember through the dark.',
  encounters:[
    {id:'ash_gate',title:'ASH GATE',kind:'normal',target:800,subtitle:'Ignite the path.',symbol:'♨'},
    {id:'the_furnace',title:'THE FURNACE',kind:'normal',target:1800,subtitle:'Keep the fire alive.',symbol:'✦'},
    {id:'ember_keeper',title:'EMBER KEEPER',kind:'boss',target:3000,
      subtitle:'The flames demand a price.',symbol:'♛',
      objective:{type:'snap_target_tax',pointsPerSnap:200}}
  ],
  relics:[
    relic('berserker','jackpot_spark','JACKPOT SPARK',9,'common','✦',
      'First FLIP crossing each gate grants +1 extra JACKPOT.',{effect:'first_flip_cross_extra_jackpot'}),
    relic('berserker','bloodlust','BLOODLUST',5,'common','♨',
      'Every third safe FLIP in a row adds 9 to the Pot.'),
    relic('berserker','burning_fuse','BURNING FUSE',8,'rare','✶',
      'Keep SWING on the first noncrossing FLIP per Pot that would cost a tier. Zero still resets it.'),
    relic('berserker','devils_bargain','DEVIL’S BARGAIN',18,'rare','✧',
      'BANK pays 30% more.'),
    relic('berserker','heart_of_the_furnace','HEART OF THE FURNACE',26,'epic','♠',
      'Double the fifth consecutive safe FLIP card’s Pot value. Once per Pot.'),

    relic('duelist','steady_hand','STEADY HAND',9,'common','✥',
      'Save the first SWING tier you would lose to a noncrossing STEER each gate.',{effect:'first_noncross_steer_free'}),
    relic('duelist','swing_coil','SWING COIL',4,'common','↯',
      'First STEER crossing each gate gains +1 extra SWING.',{effect:'first_steer_cross_extra_swing'}),
    relic('duelist','twin_blades','TWIN BLADES',7,'rare','⚔',
      'Every second STEER crossing in a row adds 8 to the Pot.'),
    relic('duelist','sharpened_edge','SHARPENED EDGE',11,'rare','❖',
      'A STEER crossing from a distance of 7+ adds 3 to the Pot.'),
    relic('duelist','executioners_rhythm','EXECUTIONER’S RHYTHM',16,'epic','✠',
      'Three STEER crossings in a row grant +1 JACKPOT. Once per Pot.'),

    relic('treasurer','vault_seal','VAULT SEAL',3,'common','▣',
      'First BANK each gate keeps your hand capacity.',{effect:'first_bank_keep_capacity'}),
    relic('treasurer','merchants_coin','MERCHANT’S COIN',4,'common','◉',
      'A BANK below 150 points pays 55 extra points, after tax.'),
    relic('treasurer','compound_interest','COMPOUND INTEREST',18,'rare','✸',
      'BANK pays +5% per earlier BANK this gate, up to +20%.'),
    relic('treasurer','smugglers_pocket','SMUGGLER’S POCKET',12,'rare','♦',
      'Restore one hand slot on the second BANK each gate, up to the starting size.'),
    relic('treasurer','golden_idol','GOLDEN IDOL',6,'common','♜',
      'Every third BANK pays 400 extra points.'),

    relic('necromancer','ashen_remains','ASHEN REMAINS',8,'common','♧',
      'Recover 25% of the lost base Pot after a SNAP, up to 10 points.'),
    relic('necromancer','bone_collector','BONE COLLECTOR',10,'common','♱',
      'Every third noncrossing STEER discarded this gate adds 4 to the Pot.'),
    relic('necromancer','vengeful_spirit','VENGEFUL SPIRIT',14,'rare','☽',
      'After an unshielded SNAP, your next crossing grants +1 extra SWING.'),
    relic('necromancer','grave_robber','GRAVE ROBBER',15,'rare','❦',
      'On an unshielded SNAP, return the last ordinary Pot card to an open hand slot.'),
    relic('necromancer','phoenix_heart','PHOENIX HEART',21,'epic','♥',
      'Your first SNAP saves half your Pot, up to 20 points.'),

    relic('royalist','herald','HERALD',14,'common','♛',
      'SUMMON two Royals in a row.',{effect:'summon_chain_plus_one'}),
    relic('royalist','jacks_lantern','JACK’S LANTERN',7,'common','✹',
      'STEER Jack safely to reveal the next two FLIPs.',{requiresRoyal:'J'}),
    relic('royalist','queens_gambit','QUEEN’S GAMBIT',14,'rare','♕',
      'A Queen crossing grants +2 SWING.',{requiresRoyal:'Q'}),
    relic('royalist','eternal_crown','ETERNAL CROWN',23,'rare','♚',
      'King’s BANK bonus loses only 5 percentage points per move.',{requiresRoyal:'K'}),
    relic('royalist','royal_bloodline','ROYAL BLOODLINE',24,'epic','♔',
      'Each new Royal rank used adds 10% to later BANKs.'),

    relic('alchemist','hollow_bell','HOLLOW BELL',13,'common','◬',
      'Land on exactly zero to add 15 to the Pot.'),
    relic('alchemist','mirror_shard','MIRROR SHARD',11,'common','±',
      'Reverse one ordinary hand card with a free Polarity each gate.'),
    relic('alchemist','crimson_resonance','CRIMSON RESONANCE',17,'rare','✺',
      'Matching the top Pot suit on a STEER deposit grants 4 resonance instead of 2, up to 12.'),
    relic('alchemist','philosophers_stone','PHILOSOPHER’S STONE',19,'rare','◇',
      'First exact zero each gate keeps your highest multiplier factor.'),
    relic('alchemist','the_black_sun','THE BLACK SUN',27,'epic','☀',
      'After exact zero, your next crossing earns +2 JACKPOT. Once per Pot.')
  ],
  rewards:{offerCount:3,pickCount:1,maxPerGate:1}
};
export const LAST_FLAME_RELICS=Object.fromEntries(LAST_FLAME.relics.map(relic=>[relic.id,relic]));
export const LAST_FLAME_ENCOUNTERS=Object.fromEntries(LAST_FLAME.encounters.map(encounter=>[encounter.id,encounter]));
