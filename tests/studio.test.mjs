import test from 'node:test';
import assert from 'node:assert/strict';
import { available, debugStart, catalog, victories } from '../src/studio/catalog.js';
import { simulate, sceneFixture } from '../src/studio/simulator.js';
import {
  isValidJourney,
  stepJourney,
  recordJourneyProgress,
  EMPTY_JOURNEY_PROGRESS,
} from '../src/external/overswingJourney.js';
import { builds } from '../src/premium/codex.js';
import { campaignNextLevel } from '../src/external/overswingCampaign.js';
import { potCrackForAction } from '../src/external/overswingFeedback.js';

test('debug access is explicit, with only known scenes playable', () => {
  for (const q of ['', '?level=1', '?play=oracle', '?debug=0', '?showcase=30'])
    assert.equal(debugStart(q), null);
  assert.equal(debugStart('?debug=animations&play=oracle').play, 'oracle');
  assert.equal(debugStart('?debug=1&play=__proto__').play, null);
});
test('menu and secondary unlocks are monotonic at every frontier', () => {
  for (let level = 1; level <= 30; level++) {
    const shown = Object.keys(available(level)).filter((key) => available(level)[key]);
    assert.deepEqual(
      shown,
      ['codex', 'market', 'chapters', 'sets', 'heroes', 'styles', 'daily', 'endless', 'crown'].slice(
        0,
        [3, 7, 7, 9, 11, 12, 13, 19, 25].filter((n) => level >= n).length,
      ),
    );
  }
});
test('all 90 gate fixtures and victory milestones use valid journeys', () => {
  const before = JSON.stringify(EMPTY_JOURNEY_PROGRESS);
  for (let level = 1; level <= 30; level++) {
    for (let gate = 1; gate <= 3; gate++) {
      const { run } = simulate({ level, gate }, 'gate');
      assert.ok(isValidJourney(run));
      assert.equal(run.encounterIndex, gate - 1);
    }
    const { progress, run } = simulate({ level }, 'won');
    const after = recordJourneyProgress(progress, run);
    assert.equal(campaignNextLevel(after.clearedChapterIds), Math.min(level + 1, 30));
    if (victories[level]) assert.ok(!progress.seenScenes.includes(victories[level]));
  }
  assert.equal(before, JSON.stringify(EMPTY_JOURNEY_PROGRESS));
});
test('every relic and set in the gallery is reachable from its live fixture', () => {
  for (const scene of Object.values(catalog)) {
    const { run } = sceneFixture(scene);
    if (!['Relics', 'Seals'].includes(scene.group)) continue;
    assert.ok(isValidJourney(run));
    if (run.trialRelic) {
      assert.equal(run.trialRelic, scene.id);
      continue;
    }
    const next = stepJourney(run, { type: 'BUY_RELIC', relicId: run.offeredRelicIds[0] });
    assert.equal(next.phase, 'playing', scene.id);
    if (scene.group === 'Seals') assert.deepEqual(next.relicIds, builds[+scene.id.slice(4)].ids);
    else assert.deepEqual(next.relicIds, [scene.id]);
  }
});
test('bank and over-swing previews produce the real game events', () => {
  for (let level = 2; level <= 30; level++) {
    for (const mode of ['bank', 'snap']) {
      const { run } = simulate({ level }, mode);
      const next = stepJourney(run, {
        type: 'PLAY',
        action: { type: mode === 'bank' ? 'bank' : 'flip' },
      });
      const last = next.encounter.engineState.lastAction;
      if (mode === 'bank') assert.equal(last?.type, 'bank');
      else assert.ok(potCrackForAction(last), 'level ' + level);
    }
  }
});
