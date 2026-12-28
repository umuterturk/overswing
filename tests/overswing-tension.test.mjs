import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {overswingTension,musicLayerMix} from '../src/external/overswingTension.js';
import {newOverswing} from '../src/external/engines.js';
import {scoreNoteAt,createOverswingAudio} from '../src/external/overswingAudio.js';

const file=name=>readFileSync(new URL('../src/external/'+name,import.meta.url),'utf8');

test('Tension builds from gate Gold progress, cards remaining, gate level and stakes',()=>{
  const deal=newOverswing({seed:110}).deal;
  const first=overswingTension({deal,target:3000,gateLevel:1});
  const halfway=overswingTension({deal:{...deal,T:1500},target:3000,gateLevel:1});
  const fewCards=overswingTension({
    deal:{...deal,T:1500,pos:30,hand:[deal.hand[0]]},
    target:3000,gateLevel:1
  });
  const lateGate=overswingTension({
    deal:{...deal,T:1500,pos:30,hand:[deal.hand[0]]},
    target:3000,gateLevel:36
  });
  assert.equal(first,.06);
  assert.ok(first<halfway&&halfway<fewCards&&fewCards<lateGate);
  assert.ok(overswingTension({
    deal:{...deal,S:9,W:9,pot:[2,5,8],flipFactor:9,jackpotFactor:9},
    target:3000,gateLevel:1
  })>first);
  const a=musicLayerMix(first),b=musicLayerMix(lateGate);
  for(const k of ['percussion','menace','bass'])assert.ok(a[k]<b[k]);
  assert.equal(a.melody,1);assert.equal(b.melody,1);
  assert.equal(scoreNoteAt(0),scoreNoteAt(64));
  assert.equal(scoreNoteAt(31),scoreNoteAt(95));
  const audio=createOverswingAudio(null);
  assert.equal(audio.setTension(.73),.73);
  assert.equal(audio.tension,.73);
  assert.equal(audio.setTension(3),1);
  audio.dispose();
  const src=file('overswingAudio.js');
  assert.match(src,/smoothedTension\+=rate\*\(targetTension-smoothedTension\)/);
  assert.match(src,/const note=scoreNoteAt\(step,trackId\)/);
  assert.match(src,/synthwaveBassPitch/);
  assert.match(src,/layers\.percussion/);
  assert.match(src,/layers\.menace/);
});
test('Success never displays GAME OVER on a campaign gate and ZERO is layered above cards',()=>{
  const game=file('OverswingPlay.jsx');
  assert.match(game,/!isJourney&&s\.status==='over'/);
  assert.match(game,/DEAL COMPLETE/);
  assert.match(game,/return createPortal\(<div className=\{'os8-impact/);
  const css=file('overswingVisualFix.css');
  assert.match(css,/\.os8-impact\.os8-impact-over-card/);
  assert.match(css,/z-index:1076/);
});
test('Secondary actions use pixel icons, Royal gameplay buttons stay compact',()=>{
  const icon=file('OverswingAbilityIcon.jsx');
  assert.match(icon,/<GameIcon kind=\{kind\}/);
  const game=file('OverswingPlay.jsx'),journey=file('OverswingJourney.jsx');
  assert.doesNotMatch(game,/RoyalPortrait/);
  assert.doesNotMatch(journey,/RoyalPortrait/);
  assert.match(journey,/<Discovery id=\{newRoyal\} royal/);
  assert.doesNotMatch(game,/scout\.webp/);
  const css=file('overswingVisualFix.css');
  assert.match(css,/\.os8-ability-shuffle/);
  assert.match(css,/\.os8-ability-polarity/);
  assert.match(css,/\.os8-ability-shield/);
  assert.match(css,/\.os8-card\.os8-royal\.os8-red/);
  assert.match(css,/\.os8-card\.os8-royal\.os8-black/);
});
