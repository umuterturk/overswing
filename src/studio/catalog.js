import { LAST_FLAME } from '../external/overswingJourneyContent.js';
import { WILD_RULES } from '../external/overswingWilds.js';
import { ROYAL_RULES } from '../external/overswingRoyals.js';
import { CHAPTERS } from '../premium/story.js';
import { builds } from '../premium/codex.js';

export const thresholds = {
  codex: 3,
  heroes: 5,
  market: 6,
  chapters: 7,
  sets: 9,
  styles: 12,
  daily: 13,
  endless: 19,
  crown: 25,
};
export const available = (level) =>
  Object.fromEntries(Object.entries(thresholds).map(([id, n]) => [id, level >= n]));
export const victories = {
  1: 'warden',
  4: 'oracle',
  7: 'reaper',
  12: 'daily',
  18: 'endless',
  24: 'crown',
  30: 'dawn',
};
export function debugStart(search) {
  const params = new URLSearchParams(search),
    mode = params.get('debug'),
    play = params.get('play');
  return ['1', 'animations', 'progression'].includes(mode)
    ? { mode, play: Object.hasOwn(catalog, play) ? play : null }
    : null;
}

const gold = '#ffab43',
  ice = '#67ecff',
  violet = '#bb82ff',
  red = '#ff504b';
export const catalog = {};
function add(id, group, title, copy, icon, seconds, level, tint = gold, cue = 'forgeHit') {
  catalog[id] = { id, group, title, copy, icon, seconds, tint, cue, level };
}
add('ignition', 'Journey', 'The Last Flame', 'One coal. One way home.', 'the_furnace', 6.5, 1);
add(
  'warden',
  'Heroes',
  'The Warden',
  'Bank 200 or more to save a hand slot once per gate.',
  'warden',
  3.2,
  2,
);
add(
  'oracle',
  'Heroes',
  'The Oracle',
  'Your first two crossing flips each reveal the next card.',
  'oracle',
  4,
  5,
  ice,
  'summon',
);
add(
  'reaper',
  'Heroes',
  'The Reaper',
  'Steer across zero from ±6 or farther to feed the pot.',
  'reaper',
  4,
  8,
  violet,
  'gateRumble',
);
add(
  'codex',
  'Collection',
  'The Codex',
  'Your discoveries are written here.',
  'devils_bargain',
  1.8,
  3,
  gold,
  'dealCard',
);
add('market', 'Collection', 'The Market', 'Equip Royals and spend your gold.', 'chest', 2, 6);
add(
  'sets',
  'Collection',
  'A connection awakens',
  'Carry three linked relics in one run to earn a seal.',
  'twin_blades',
  2.1,
  9,
  violet,
  'summon',
);
add(
  'styles',
  'Collection',
  'Card finishes',
  'Choose your deck in the Codex.',
  'deck',
  2.1,
  12,
  gold,
  'dealCard',
);
add(
  'daily',
  'Trials',
  'Daily Trial',
  'Three gates. A new deal every day.',
  'twin_blades',
  4,
  13,
  red,
  'gateRumble',
);
add(
  'endless',
  'Trials',
  'Endless',
  'Carry your relics into the abyss. How far can you descend?',
  'the_black_sun',
  4.5,
  19,
  violet,
  'gateRumble',
);
add(
  'crown',
  'Journey',
  'One flame remains',
  'Six rivals stand between you and the dawn.',
  'deck',
  9,
  25,
  '#ffe8a9',
);
add(
  'dawn',
  'Journey',
  'First Dawn',
  'You brought the fire home.',
  'deck',
  8,
  30,
  '#fff2b4',
  'homecoming',
);
for (const ch of CHAPTERS)
  add(
    'chapter' + (ch.index + 1),
    'Chapters',
    ch.title,
    ch.scene,
    'devils_bargain',
    3.5,
    ch.first,
    gold,
    'dealCard',
  );
for (const [i, id] of ['J', 'Q', 'K'].entries())
  add(
    id,
    'Royals',
    ROYAL_RULES[id].title,
    ROYAL_RULES[id].description,
    id,
    [4.2, 3.5, 3.8][i],
    6 + i * 3,
    [gold, red, gold][i],
    'summon',
  );
for (const [id, n] of Object.entries({ shield: 7, shuffle: 10, polarity: 11 }))
  add(id, 'Tactics', WILD_RULES[id].name, WILD_RULES[id].description, id, 2.2, n, ice);
for (const r of LAST_FLAME.relics)
  add(
    r.id,
    'Relics',
    r.title,
    r.description,
    r.id,
    { vault_seal: 2.8, swing_coil: 2, steady_hand: 2 }[r.id] || 0.88,
    r.level,
    { rare: ice, epic: violet }[r.rarity],
  );
for (const [i, b] of builds.entries())
  add('seal' + i, 'Seals', b.name, 'Set complete · seal earned', b.ids[0], 2.2, 9, violet, 'victory');
