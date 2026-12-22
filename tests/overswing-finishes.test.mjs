import test from 'node:test';
import assert from 'node:assert/strict';
import {FINISHES,ownsFinish,equipFinish} from '../src/premium/finishes.js';
import {EMPTY_JOURNEY_PROGRESS,restoreJourneyProgress} from '../src/external/overswingJourney.js';

const profile={...EMPTY_JOURNEY_PROGRESS,lifetimeGold:40000};
const approved={confirmed:true};

test('spending requires explicit approval, sufficient current funds and no paused run',()=>{
  for(const item of FINISHES.filter(f=>f.price)){
    const short={...profile,lifetimeGold:item.price-1};
    assert.equal(equipFinish(profile,item.id),profile);
    assert.equal(equipFinish(profile,item.id,{...approved,locked:true}),profile);
    assert.equal(equipFinish(short,item.id,approved),short);
    assert.equal(ownsFinish(profile,item),false);
  }
  assert.equal(equipFinish(profile,'unknown',approved),profile);
});

test('a confirmed unlock debits campaign gold once, survives save and can be re-equipped for free',()=>{
  const frost=equipFinish(profile,'frost',approved);
  assert.equal(frost.lifetimeGold,28000);
  assert.deepEqual(frost.ownedFinishes,['frost']);
  assert.equal(equipFinish(frost,'frost',approved),frost);
  assert.equal(profile.lifetimeGold,40000);
  const imperial=equipFinish(frost,'imperial',approved);
  const restored=restoreJourneyProgress(JSON.parse(JSON.stringify(imperial)));
  assert.equal(restored.lifetimeGold,0);
  assert.deepEqual(restored.ownedFinishes,['frost','imperial']);
  assert.equal(restored.finishId,'imperial');
  const original=equipFinish(restored,'original');
  assert.equal(original.finishId,'original');
  assert.deepEqual(equipFinish(original,'frost'),{...restored,finishId:'frost'});
});

test('Dawn unlocks only by clearing level 30, including after spending all gold',()=>{
  assert.equal(equipFinish(profile,'dawn',approved),profile);
  const won={...profile,lifetimeGold:0,clearedChapterIds:['the_last_flame']};
  assert.deepEqual(equipFinish(won,'dawn'),{...won,finishId:'dawn'});
});
