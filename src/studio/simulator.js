import { levelPreview, startOpening, stepJourney, startJourney } from '../external/overswingJourney.js';
import { LAST_FLAME } from '../external/overswingJourneyContent.js';
import { CAMPAIGN_LEVELS } from '../external/overswingCampaign.js';
import { builds } from '../premium/codex.js';
import { catalog } from './catalog.js';

export function simulate(
  { level = 1, gate = 1, heroId = 'warden', gold, royals = [], relics = [] },
  mode,
) {
  const all = mode === 'all';
  if (all) level = 30;
  const fixture = levelPreview('?level=' + level);
  const progress = {
    ...fixture.progress,
    heroId: all ? 'reaper' : heroId,
    seenScenes: Object.values(catalog)
      .filter((s) => all || s.level < level)
      .map((s) => s.id),
  };
  // Later-level fixtures represent players who already learned Snap in Level 2.
  if (level > 2) progress.seenScenes.push('lesson:snap');
  if (gold !== undefined) progress.lifetimeGold = gold;
  if (all)
    Object.assign(progress, {
      clearedChapterIds: CAMPAIGN_LEVELS.map((l) => l.id),
      discoveredRelicIds: LAST_FLAME.relics.map((r) => r.id),
      codex: { found: builds.map((b) => b.name) },
      ownedFinishes: ['imperial', 'frost'],
      lifetimeGold: 100000,
    });
  const base = { progress, view: 'map', run: null };
  if (mode === 'map' || all) return base;
  if (mode === 'start' && fixture.run) {
    fixture.run.heroId = heroId;
    fixture.run.goldStart = progress.lifetimeGold;
  }
  if (mode === 'start') return { ...base, view: 'journey', run: level === 1 ? null : fixture.run };
  let run =
    level === 1
      ? startOpening()
      : startJourney(Date.now(), progress.lifetimeGold, level, royals, {
          campaign: true, scoringVersion: 1, balance71:true,
          heroId,
          wildInventory: { shield: 3, shuffle: 3, polarity: 3 },
        });
  if (mode === 'won') gate = 3;
  run = stepJourney({ ...run, phase: 'choosing_relic', shopForGate: gate - 1 }, { type: 'SKIP_RELIC' });
  if (level > 1) run = { ...run, relicIds: relics, purchasedRelicIds: relics };
  if (mode === 'won' || mode === 'lost') {
    run.phase = mode;
    run.completedEncounters = LAST_FLAME.encounters.slice(0, gate).map(({ id, target }, i) => {
      const passed = mode === 'won' || i < gate - 1;
      return { id, target, passed, snaps: 0, finalScore: passed ? target : 0 };
    });
  }
  if (mode === 'bank' || mode === 'snap') {
    const d = run.encounter.engineState.deal;
    d.S = 0;
    d.deck = [...d.deck];
    d.deck.splice(d.pos, 3, 2, 24, 19);
    run = stepJourney(run, { type: 'PLAY', action: { type: 'flip' } });
    run = stepJourney(run, { type: 'PLAY', action: { type: 'flip' } });
    if (mode === 'snap') {
      const deal = run.encounter.engineState.deal;
      deal.S = 10;
      deal.deck = [...deal.deck];
      deal.deck[deal.pos] = 19;
    }
  }
  return { ...base, view: 'journey', run, passing: mode === 'gate' };
}

// Populate an actual gate offer, including the prior two picks for a set.
// The campaign engine still checks eligibility when the player taps Take.
export function sceneFixture(scene) {
  const { group, id, level } = scene;
  if (group === 'Chapters' || group === 'Collection' || group === 'Heroes') {
    const base = simulate({ level }, 'map');
    base.scene = id;
    if (id === 'codex') base.progress.discoveredRelicIds = ['vault_seal'];
    return base;
  }
  if (group !== 'Seals' && group !== 'Relics') return simulate({ level }, 'start');
  if (['vault_seal'].includes(id)) return simulate({ level }, 'start');
  const parts = group === 'Seals' ? builds[+id.slice(4)].ids : [id];
  const base = simulate(
    { level: 30, gate: 3, royals: ['J', 'Q', 'K'], relics: parts.slice(0, -1) },
    'gate',
  );
  base.passing = false;
  base.progress.discoveredRelicIds = parts.slice(0, -1);
  base.progress.seenScenes = [];
  Object.assign(base.run, { phase: 'choosing_relic', shopForGate: 2, offeredRelicIds: parts.slice(-1) });
  return base;
}
