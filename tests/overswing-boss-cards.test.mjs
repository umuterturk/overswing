import assert from 'node:assert/strict';
import test from 'node:test';
import {OVERSWING_ENEMIES} from '../src/external/overswingEnemies.js';
import {bossStory} from '../src/premium/bossStories.js';
import {gameSession} from '../src/premium/showcase.js';
import {storyPreview, victoryLine} from '../src/premium/story.js';

test('each rival has a short, distinct story separate from the victory text',()=>{
  const stories=OVERSWING_ENEMIES.map(({level,line})=>{
    const story=bossStory(level);
    assert.ok(story?.length>0&&story.length<=155,'level '+level);
    assert.notEqual(story,line);
    assert.notEqual(story,victoryLine(level));
    return story;
  });
  assert.equal(new Set(stories).size,30);
  for(const id of [0,-1,1.5,31,'2',null,undefined])assert.equal(bossStory(id),undefined);
});

test('a shared boss card uses the map and cannot consume a level reset',()=>{
  for(const {level} of OVERSWING_ENEMIES){
    const url='?showcase='+level+'&boss=1&level=29';
    const session=gameSession(url);
    assert.equal(session.bossLevel,level);
    assert.equal(session.view,'map');
    assert.equal(session.temporary,true);
    assert.equal(session.showcase,true);
    assert.equal(storyPreview(url),undefined);
  }
  assert.equal(gameSession('?boss=1'),null);
  assert.equal(gameSession('?showcase=31&boss=1&level=29'),null);
  assert.equal(gameSession('?showcase=29').bossLevel,undefined);
  assert.equal(gameSession('?showcase=1').view,'journey');
  assert.equal(gameSession('?showcase=1&boss=1').view,'map');
});
