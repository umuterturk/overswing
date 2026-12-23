import test from 'node:test';
import assert from 'node:assert/strict';
import {levelPreview,resetJourneyAtLevel,restoreJourneyProgress} from '../src/external/overswingJourney.js';
import {restoreHeroes,recruit} from '../src/premium/recruitment.js';
import {gameSession} from '../src/premium/showcase.js';

const at=n=>levelPreview('?level='+n,42).progress;
test('the first hero is free and later heroes require their milestone and price',()=>{
  const start=at(2);
  assert.equal(recruit(start,'warden').lifetimeGold,start.lifetimeGold);
  for(const [id,level,price] of [['oracle',11,6000],['reaper',21,12000]]){
    const early={...at(level-1),lifetimeGold:100000};
    assert.equal(recruit(early,id),early);
    const short={...at(level),lifetimeGold:price-1};
    assert.equal(recruit(short,id),short);
    const owned=recruit({...short,lifetimeGold:price},id);
    assert.equal(owned.lifetimeGold,0);
    assert.equal(recruit(owned,id),owned);
    assert.equal(recruit(owned,'unknown'),owned);
    const resumed=restoreJourneyProgress(JSON.parse(JSON.stringify(owned)));
    assert.deepEqual(recruit(recruit(resumed,'warden'),id),owned);
    const next=resetJourneyAtLevel(resumed,null,level,45,resumed.heroId);
    assert.equal(next.run.heroId,'warden');
    assert.equal(resetJourneyAtLevel({...resumed,lifetimeGold:600},null,level,46,id).run.heroId,id);
    assert.equal(next.run.goldStart,0);
    assert.equal(gameSession('?showcase='+level+'&hero='+id).temporary,true);
  }
});
test('legacy saves retain eligible heroes without granting future discoveries',()=>{
  for(const [level,count] of [[2,1],[5,2],[7,2],[8,3]]){
    const old=at(level);
    delete old.ownedHeroIds;
    const migrated=restoreHeroes(old);
    assert.equal(migrated.lifetimeGold,old.lifetimeGold);
    assert.equal(migrated.ownedHeroIds.length,count);
    const later={...migrated,clearedChapterIds:at(9).clearedChapterIds};
    assert.equal(restoreHeroes(later),later);
  }
});
