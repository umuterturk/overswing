import test from 'node:test';
import assert from 'node:assert/strict';
import {builds,lore,chronicle} from '../src/premium/codex.js';
import {gameSession} from '../src/premium/showcase.js';
import {LAST_FLAME} from '../src/external/overswingJourneyContent.js';
import {EMPTY_JOURNEY_PROGRESS as initial,restoreJourneyProgress} from '../src/external/overswingJourney.js';

test('all relics have a signature build and an entry',()=>{
  assert.equal(builds.length,12);
  const ids=LAST_FLAME.relics.map(r=>r.id).sort();
  assert.deepEqual([...new Set(builds.flatMap(b=>b.ids))].sort(),ids);
  assert.deepEqual(Object.keys(lore).sort(),ids);
});
test('set seals require concurrent effects, survive reload and count only once',()=>{
  const {ids,name}=builds[0];
  const run={runId:'a',relicIds:ids.slice(0,2)};
  const p=chronicle(initial,run,500);
  const q=chronicle(p,{runId:'b',relicIds:ids.slice(-1)},600);
  assert.deepEqual(q.codex.found,[]);
  const complete={runId:'c',relicIds:ids};
  const r=chronicle(q,complete,700);
  const loaded=restoreJourneyProgress(JSON.parse(JSON.stringify(r)));
  assert.equal(chronicle(loaded,complete,660),loaded);
  assert.deepEqual(loaded.codex.found,[name]);
  for(const id of ids)assert.deepEqual(loaded.codex.stats[id],{count:2,last:'c',best:700});
});
test('showcase never commits a level jump and normal debug resets still work',()=>{
  assert.equal(gameSession('?level=23').temporary,false);
  assert.equal(gameSession('?showcase=30').temporary,true);
  assert.equal(gameSession('?showcase=30&level=1').level,30);
  assert.equal(gameSession('?showcase=31&level=5'),null);
  assert.equal(gameSession(''),null);
});
