import {HEROES} from '../external/overswingEncounters.js';
import {CHAPTERS,storyChapter} from './story.js';
import {builds} from './builds.js';

export {builds};
export const masteryChapters=CHAPTERS.slice(2);

// A boss win can light one mark even when the player skipped every relic.
// The encounter's challenge counter resets on retries, so a failed attempt
// cannot supply charges towards the winning attempt.
function recordMastery(mastery,run){
  if(!run.campaign||run.mode!=='campaign'||run.phase!=='won'||run.encounterIndex!==2)return mastery;
  const chapter=storyChapter(run.levelNumber);
  if(!masteryChapters.includes(chapter))return mastery;
  const hero=HEROES.find(h=>h.id===run.heroId);
  if(!hero||run.encounter?.challenge?.heroCount!==hero.limit)return mastery;
  const marks=mastery?.[hero.id]||[];
  return marks.includes(chapter.numeral)?mastery:{...mastery,[hero.id]:[...marks,chapter.numeral]};
}

export function chronicle(profile,run,score){
  if(!run)return profile;
  const old=profile.codex||{}, key=run.runId;
  const mastery=recordMastery(old.mastery,run);
  const stats={...old.stats};
  let updated=false;
  for(const id of run.relicIds||[]){
    const previous=stats[id]||{};
    if(previous.last===key&&previous.best>=score)continue;
    updated=true;
    stats[id]={last:key,count:(previous.count||0)+(previous.last===key?0:1),
      best:Math.max(previous.best||0,score)};
  }

  // Run score changes on settlement. A BANK can beat a record mid-gate,
  // while that score is unchanged. Store actual points, never a preview.
  const action=run.encounter?.engineState?.lastAction;
  const points=action?.type==='bank'?action.points:0;
  if(!updated&&mastery===old.mastery&&!points)return profile;
  const sets=builds.filter(b=>b.ids.every(id=>run.relicIds?.includes(id)));
  let bestBanks=old.bestBanks;
  for(const {name} of sets){
    if(points>(bestBanks?.[name]?.points||0)){
      bestBanks={...bestBanks,[name]:{points,mode:run.mode,level:run.levelNumber}};
    }
  }
  if(!updated&&mastery===old.mastery&&bestBanks===old.bestBanks)return profile;
  const found=[...new Set([...(old.found||[]),...sets.map(b=>b.name)])];
  return {...profile,codex:{...old,stats,found,mastery,bestBanks}};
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
