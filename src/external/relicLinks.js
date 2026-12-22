import {builds} from '../premium/codex.js';
import {LAST_FLAME_RELICS} from './overswingJourneyContent.js';

// These combinations share a useful tactic. Highlighting a connection never
// modifies a score or promises an extra bonus for a set.
const tactics = [
  ['Swing the Queen across zero', 'queens_gambit', 'twin_blades', 'executioners_rhythm', 'sharpened_edge'],
  ['Scout a safe FLIP streak', 'jacks_lantern', 'burning_fuse', 'heart_of_the_furnace', 'bloodlust'],
  ['Save the crown for BANK 3', 'eternal_crown', 'golden_idol'],
  ['Reverse a card to hit zero', 'mirror_shard', 'hollow_bell', 'the_black_sun', 'philosophers_stone'],
  ['Soften a risky SNAP', 'devils_bargain', 'phoenix_heart', 'ashen_remains', 'vengeful_spirit'],
  ['Collect on missed crossings', 'bone_collector', 'steady_hand'],
];

export function linkedRelic(id, equipped) {
  const completed=builds.find(set=>set.ids.includes(id)&&set.ids.every(key=>key===id||equipped.includes(key)));
  if(completed)return {link:completed.ids.find(key=>key!==id),hint:'Seal · '+completed.name,complete:true};
  // The first relic of each tactic is the anchor. The other relics only
  // qualify if they pair with that anchor.
  for(const [hint,anchor,...rest] of tactics) {
    const link=equipped.find(other=>
      (id===anchor&&rest.includes(other))||(other===anchor&&rest.includes(id)));
    if(link)return {link,hint};
  }
  const set=builds.find(item=>item.ids.includes(id)&&item.ids.some(key=>key!==id&&equipped.includes(key)));
  if(set)return {link:set.ids.find(key=>key!==id&&equipped.includes(key)),hint:set.name+' · 2/3'};
  const family=LAST_FLAME_RELICS[id]?.archetype;
  const link=family&&equipped.find(other=>other!==id&&LAST_FLAME_RELICS[other]?.archetype===family);
  return link?{link,hint:'Pairs with '+LAST_FLAME_RELICS[link].title}:null;
}
