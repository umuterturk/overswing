import test from 'node:test';
import assert from 'node:assert/strict';
import {linkedRelic} from '../src/external/relicLinks.js';
import {LAST_FLAME_RELICS} from '../src/external/overswingJourneyContent.js';
import {builds} from '../src/premium/codex.js';

test('every Codex seal appears in the draft when its last piece is offered in any order',()=>{
  for(const set of builds){
    for(const id of set.ids){
      const carried=Object.freeze(set.ids.filter(key=>key!==id));
      const match=linkedRelic(id,carried);
      assert.equal(match.hint,'Seal · '+set.name);
      assert.ok(match.complete);
      assert.ok(carried.includes(match.link));
      assert.ok(LAST_FLAME_RELICS[match.link]);
    }
  }
});

test('links are symmetric, only reference carried relics, and never claim a seal on a pair',()=>{
  const ids=Object.keys(LAST_FLAME_RELICS);
  for(const id of ids){
    assert.equal(linkedRelic(id,[]),null);
    for(const other of ids.filter(key=>key!==id)){
      const link=linkedRelic(id,[other]);
      assert.equal(!!link,!!linkedRelic(other,[id]));
      if(link){
        assert.equal(link.link,other);
        assert.ok(!link.complete);
      }
    }
  }
  assert.equal(linkedRelic('mirror_shard',['the_black_sun']).hint,'Reverse a card to hit zero');
  assert.equal(linkedRelic('herald',['vault_seal']),null);
});
