import test from 'node:test';
import assert from 'node:assert/strict';
import {mask} from '../scripts/extract-relics.mjs';

test('black keyhole and narrow seams stay opaque, surrounding matte stays clear',()=>{
  const size=41, rgb=Buffer.alloc(size*size*3);
  const index=(x,y)=>y*size+x;
  for(let y=8;y<=32;y++) for(let x=8;x<=32;x++){
    if((x===20 && y<20) || Math.hypot(x-20,y-20)<6) continue;
    rgb[index(x,y)*3]=180;
  }
  rgb[index(7,20)*3]=11;
  const alpha=mask(rgb,size);
  assert.equal(alpha[index(20,20)],255);
  assert.equal(alpha[index(20,11)],255);
  assert.equal(alpha[index(6,20)],0);
  assert.ok(alpha[index(7,20)]>0 && alpha[index(7,20)]<255);
  assert.equal(alpha[index(40,40)],0);
});
