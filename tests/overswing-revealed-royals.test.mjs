import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {royalRank,royalSuit,royalId,ROYAL_NAMES} from '../src/external/overswingRoyals.js';
import {suit,label,rank} from '../src/external/engines.js';

const source=path=>readFileSync(new URL('../src/external/'+path,import.meta.url),'utf8');
const SUITS=['♥','♦','♠','♣'];

test('all twelve J/Q/K combinations retain their authentic red or black suits',()=>{
  for(const royal of ROYAL_NAMES)for(let index=0;index<4;index++){
    const id=royalId(royal,index);
    assert.equal(royalRank(id),royal);
    assert.equal(royalSuit(id),index);
    assert.equal(suit(id),index);
    assert.equal(label(id),royal+SUITS[index]);
    assert.equal(rank(id),{J:11,Q:12,K:13}[royal]);
  }
});
test('Scout illustration appears on discovery while hand cards keep their suits',()=>{
  const play=source('OverswingPlay.jsx');
  const journey=source('OverswingJourney.jsx');
  const burn=source('Burn.jsx');
  for(const jsx of [play,journey,burn])assert.doesNotMatch(jsx,/RoyalPortrait/);
  assert.match(source('OverswingMarket.jsx'),/royalFace/);
  const discovery=source('../studio/Cinematic.jsx');
  assert.match(discovery,/scout\.webp/);
  assert.ok(discovery.includes("s.id === 'J' ? jack : box"));
  assert.doesNotMatch(play,/scoutArt/);
  assert.match(play,/royalRank\(id\)\?' os8-royal'/);
  assert.match(play,/suit\(id\)<2\?'os8-red':'os8-black'/);
  const css=source('overswingVisualFix.css');
  assert.match(css,/\.os8-card\.os8-royal\.os8-red/);
  assert.match(css,/\.os8-card\.os8-royal\.os8-black/);
  assert.match(css,/\.oj-royal-symbol-j/);
  assert.match(css,/\.oj-royal-symbol-q/);
  assert.match(css,/\.oj-royal-symbol-k/);
  assert.match(css,/\.oj-royal-card/);
});
test('Burn selects a real hand card and shows a refill count without exposing future cards',()=>{
  const burn=source('Burn.jsx');
  assert.match(burn,/<CardFace/);
  assert.match(burn,/burnRefillCount\(/);
  assert.match(burn,/\.hand\b/);
  assert.doesNotMatch(burn,/\.deck\[|\.deck\.slice|revealedCardIds|REVEAL ALL/);
  const play=source('OverswingPlay.jsx');
  assert.match(play,/burnOffer\(journey\)/);
  assert.match(play,/burnUsed\(journey\)/);
  assert.match(play,/onConfirm=\{confirmBurn\}/);
});
test('JACKPOT and ZERO/SNAP impacts are above the flying card but below Pot fracture',()=>{
  const feedback=source('OverswingFeedback.jsx');
  const block=feedback.slice(feedback.indexOf('export function MultiplierBurst'),
    feedback.indexOf('// Additional translucent glass fracture'));
  assert.match(block,/return createPortal\(/);
  assert.match(block,/document\.body\)/);
  const play=source('OverswingPlay.jsx');
  assert.match(play,/os8-impact-over-card/);
  assert.match(play,/return createPortal\(<div className=\{'os8-impact/);
  const css=source('overswingFeedback.css');
  const flightCss=source('overswing.css');
  const fix=source('overswingVisualFix.css');
  const z=(text,selector)=>{
    const idx=text.indexOf(selector);
    assert.ok(idx>=0,'No selector '+selector);
    const block=text.slice(idx,text.indexOf('}',idx));
    const result=block.match(/z-index:\s*(\d+)/);
    assert.ok(result,'No layer '+selector);
    return +result[1];
  };
  const flight=z(flightCss,'.os8-flip-flight{');
  const reward=z(css,'.os8-multiplier-burst{');
  const impact=z(fix,'.os8-impact.os8-impact-over-card{');
  const crack=z(css,'.os8-pot-crack{');
  assert.ok(flight<reward&&reward<impact&&impact<crack);
  assert.match(fix,/pointer-events:none/);
});
