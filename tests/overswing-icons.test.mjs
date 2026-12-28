import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LAST_FLAME} from '../src/external/overswingJourneyContent.js';
import {WILD_IDS} from '../src/external/overswingWilds.js';
import {ROYAL_NAMES} from '../src/external/overswingRoyals.js';

test('Each reward, tactic and gate has distinct local square artwork',()=>{
  const ids=[...WILD_IDS,...ROYAL_NAMES,'burn','deck','gold','music',
    ...LAST_FLAME.relics.map(r=>r.id),...LAST_FLAME.encounters.map(e=>e.id)];
  const assets=new Set();
  for(const id of ids){
    const data=readFileSync(new URL('../src/forge/icons/'+id+'.webp',import.meta.url));
    assert.equal(data.toString('ascii',8,16),'WEBPVP8X',id);
    const width=data.readUIntLE(24,3)+1;
    assert.equal(width,data.readUIntLE(27,3)+1,id);
    assert.ok(width>=(id==='burn'||WILD_IDS.includes(id)?320:128),id);
    assets.add(data.toString('base64'));
  }
  assert.equal(assets.size,ids.length);
});
test('Launcher icons match their declared dimensions',()=>{
  for(const size of [180,192,512]){
    const data=readFileSync(new URL('../public/overswing-icon-'+size+'.png',import.meta.url));
    assert.equal(data.readUInt32BE(16),size);
    assert.equal(data.readUInt32BE(20),size);
  }
});
