// A combination is discovered by actually carrying its items together.
// No invisible set bonuses. Each item keeps its normal engine effect.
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

export function chronicle(profile,run,score){
  if(!run?.relicIds?.length)return profile;
  const old=profile.codex||{}, key=run.runId;
  const stats={...old.stats};
  let changed=false;
  for(const id of run.relicIds){
    const previous=stats[id]||{};
    if(previous.last===key&&previous.best>=score)continue;
    changed=true;
    stats[id]={last:key,count:(previous.count||0)+(previous.last===key?0:1),
      best:Math.max(previous.best||0,score)};
  }
  if(!changed)return profile;
  const found=builds.filter(b=>b.ids.every(id=>run.relicIds.includes(id))).map(b=>b.name);
  return {...profile,codex:{stats,found:[...new Set([...(old.found||[]),...found])]}};
}

export const lore={
  jackpot_spark:'The first spark leapt across the anvil. The smith still has the scar.',
  bloodlust:'The hounds of the furnace know the rhythm of a racing heart.',
  burning_fuse:'A miner lit it at dusk. It was still burning when the valley froze.',
  devils_bargain:'The ink dries a little closer to the edge each night.',
  heart_of_the_furnace:'Put your ear to the iron. Count to four.',
  steady_hand:'A child sewed a prayer into the lining of this glove.',
  swing_coil:'Wound from the last wire of the village clock.',
  twin_blades:'The second blade always remembers where the first one struck.',
  sharpened_edge:'Even the whetstone bears the mark of the Butcher.',
  executioners_rhythm:'Two beats for the condemned. One for the man behind the mask.',
  vault_seal:'Once, this kept the flour safe from hungry kings.',
  merchants_coin:'Every face on the coin has a different price.',
  compound_interest:'The dead still collect their debts in this valley.',
  smugglers_pocket:'There is a second seam under the first.',
  golden_idol:'Every third offering brings a smile to its lips.',
  ashen_remains:'Under the grey dust, an ember waits for breath.',
  bone_collector:'He kept a tally on the inside of his wrist.',
  vengeful_spirit:'She knows a shortcut across the fire.',
  grave_robber:'Some things refuse to stay buried.',
  phoenix_heart:'Its last beat is also its first.',
  herald:'A brass note rolls between the gates. Two shadows answer.',
  jacks_lantern:'The scout who carried it never walked into a room blind.',
  queens_gambit:'She won the throne in a single step across the line.',
  eternal_crown:'Ice from the northern pass still clings to the gold.',
  royal_bloodline:'Three houses drank from this cup. Only one returned it.',
  hollow_bell:'In the instant before it rings, the whole valley holds its breath.',
  mirror_shard:'In the glass, the pendulum swings the other way.',
  crimson_resonance:'Two stones, struck together, sing in the same voice.',
  philosophers_stone:'A little of what was lost remains.',
  the_black_sun:'For one silent second the sun stood still. Then the sky caught fire.'
};
