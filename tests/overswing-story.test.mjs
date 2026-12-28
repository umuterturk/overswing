import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAMPAIGN_LEVELS, campaignNextLevel} from '../src/external/overswingCampaign.js';
import {CHAPTERS, DAWN, PROLOGUE, storyChapter, storyPreview, victoryLine} from '../src/premium/story.js';

test('every level advances the story, including existing saves at the former ending',()=>{
  assert.deepEqual(CHAPTERS.map(c=>c.last),[6,12,18,24,30]);
  const seen = new Set();
  for(const level of CAMPAIGN_LEVELS){
    const chapter = storyChapter(level.number);
    assert.equal(chapter.first,chapter.index*6+1);
    const line = victoryLine(level.number);
    assert.ok(line && line.length<90,'Short victory line at '+level.number);
    assert.ok(!seen.has(line));
    seen.add(line);
    assert.equal(chapter.beats.length,6);
    assert.ok(chapter.heading && chapter.action && chapter.paragraphs.length);
  }
  const resumed=campaignNextLevel(CAMPAIGN_LEVELS.slice(0,12).map(l=>l.id));
  assert.equal(storyChapter(resumed).title,'The Sunken Bells');
  assert.equal(storyChapter(31), undefined);
  assert.equal(victoryLine(0),'');
});

test('chapter paintings are an offline 3 × 2 atlas including a dedicated dawn scene',()=>{
  const art=readFileSync(new URL('../src/premium/chapters.webp',import.meta.url));
  assert.equal(art.toString('ascii',8,12),'WEBP');
  const header=art.toString('ascii',12,16);
  const width=header==='VP8X'?1+art.readUIntLE(24,3):art.readUInt16LE(26)&0x3fff;
  const height=header==='VP8X'?1+art.readUIntLE(27,3):art.readUInt16LE(28)&0x3fff;
  assert.equal(width/3,height/2);
  assert.ok(width/3>=512);
  assert.deepEqual([...CHAPTERS,DAWN].map(c=>c.index),[0,1,2,3,4,5]);
  assert.equal(DAWN.heading,'Breakfast');
});

test('story previews accept only the prologue and real chapter endpoints',()=>{
  assert.equal(storyPreview('?story=1'),1);
  assert.match(PROLOGUE.paragraphs[0],/breakfast/);
  assert.match(PROLOGUE.paragraphs[1],/Linn/);
  for(const {last} of CHAPTERS)assert.equal(storyPreview('?story='+last),last);
  for(const value of ['','5','31','01','06','6.0','30abc','0x1e']){
    assert.equal(storyPreview('?story='+value),undefined);
  }
  assert.equal(storyPreview('?level=30'),undefined);
});
