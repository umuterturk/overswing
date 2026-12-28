import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {startJourney,buyRoyal,EMPTY_JOURNEY_PROGRESS} from '../src/external/overswingJourney.js';
import {OVERSWING_ENEMIES,opponentForLevel} from '../src/external/overswingEnemies.js';
const read=file=>readFileSync(new URL('../src/external/'+file,import.meta.url),'utf8');

test('all thirty three-gate levels have unique enemies and unique portrait files',()=>{
  assert.equal(OVERSWING_ENEMIES.length,30);
  assert.equal(new Set(OVERSWING_ENEMIES.map(e=>e.name)).size,30);
  assert.equal(new Set(OVERSWING_ENEMIES.map(e=>e.art)).size,30);
  assert.match(opponentForLevel(1).name,/BUTCHER/);
  const map=read('OverswingCampaignMap.jsx');
  assert.match(map,/ocm-opponent-art/);
  assert.doesNotMatch(map,/ocm-path|ocm-node|M22 88/);
  assert.match(map,/trailPlay/);
  // Prior levels are selected directly on the route instead of using a back arrow.
  assert.match(map,/routeViewport/);
  assert.match(map,/<CopperPipe\b/);
  assert.match(map,/onSelect\(item\.number\)/);
  assert.match(map,/aria-current=\{[^}]*['"]step['"]/);
});

test('portrait assets resolve from document root, not stylesheet /assets folder',()=>{
  const component=read('OverswingEnemy.jsx');
  const css=read('overswingEnemy.css');
    assert.match(component,/new URL\(relative,document\.baseURI\)\.href/);
  assert.match(component,/<img key=\{src\} className="oe-paint"/);
  assert.match(component,/onError=\{\(\)=>setFailedLoads/);
  assert.match(css,/\.oe-paint\{/);
  assert.match(css,/\.oe-sprite\.fallback img/);
  assert.doesNotMatch(component,/--enemy-sprite/);
  assert.doesNotMatch(css,/background-image:var\(--enemy-sprite\)/);
  for(const {art:file} of OVERSWING_ENEMIES){
    const asset=new URL('../public/'+file,import.meta.url);
    assert.ok(statSync(asset).size>4000,file+' must exist and contain image data');
    const header=readFileSync(asset);
    assert.equal(header.toString('ascii',0,4),'RIFF');
    assert.equal(header.toString('ascii',8,12),'WEBP');
    assert.equal(header.toString('ascii',12,16),'VP8X');
    assert.ok(header[20]&16,'alpha channel required');
    assert.ok(header.readUIntLE(24,3)+1>=600);
    assert.equal(header.readUIntLE(24,3),header.readUIntLE(27,3));
  }
});

test('the Market owns Royal purchases and the gate briefing sits below the portrait',()=>{
  const jsx=read('OverswingJourney.jsx'),brief=read('OverswingGateBriefing.jsx');
  const market=read('OverswingMarket.jsx'),css=read('overswingGateBriefing.css');
  assert.doesNotMatch(jsx,/view==='prepare'|function RoyalWorkshop/);
  assert.match(jsx,/view==='market'/);
  assert.match(jsx,/oj-market-button/);
  assert.match(jsx,/<OverswingGateBriefing/);
  assert.match(jsx,/setBriefingReady\(true\)/);
  assert.match(brief,/<EnemyPortrait/);
  assert.match(brief,/campaignRuleLabels\(level,bossConfig\(run,gateIndex\)\)/);
  assert.match(brief,/run\.offeredRelicIds\.map/);
  assert.match(brief,/Skip this relic and enter gate/);
  assert.doesNotMatch(brief,/ROYAL|RoyalWorkshop/);
  assert.match(css,/\.og-panel-visible/);
  assert.match(css,/@keyframes og-panel-in/);
  assert.match(market,/ROYALS/);
  assert.match(market,/TACTICS/);
  assert.match(market,/onRoyal/);
  assert.match(market,/onWild/);
});

test('PREPARE crossfades the controls without replacing the cinematic portrait',()=>{
  const jsx=read('OverswingJourney.jsx'),intro=read('OverswingEnemy.jsx');
  const css=read('overswingEnemy.css');
  assert.match(jsx,/setIntroVisible\(true\)/);
  assert.ok(jsx.includes("prepared={!direct&&(!introVisible||briefingReady)}"));
  assert.ok(jsx.includes("run?.phase==='choosing_relic'&&!bankTransition&&createPortal("));
  assert.match(jsx,/<OverswingGateBriefing run=\{run\} embedded/);
  assert.doesNotMatch(jsx,/setIntroClosing\(true\)/);
  assert.ok(intro.includes("{direct?'ENTER':'PREPARE FOR'} GATE"));
  assert.match(intro,/oe-intro-embers/);
  assert.equal(intro.match(/<EnemyPortrait level=\{level\}/g)?.length,1,
    'a single portrait throughout preparation');
  assert.match(intro,/\{children&&<div className="oe-intro-preparation"/);
  assert.match(css,/\.oe-intro-prepared \.oe-intro-words/);
  assert.match(css,/\.oe-intro-prepared \.oe-intro-preparation/);
  assert.match(css,/\.oe-intro-prepared \.oe-intro-image-shell/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

test('cinematic intro portals outside fullscreen scale and survives refresh without old bordered layout',()=>{
  const jsx=read('OverswingJourney.jsx'),intro=read('OverswingEnemy.jsx');
  const css=read('overswingEnemy.css');
  assert.ok(jsx.includes("if(run.phase==='choosing_relic')return null;"));
  assert.ok(jsx.includes("run?.phase==='choosing_relic'&&!bankTransition&&createPortal("));
  assert.ok(jsx.includes("document.body)"));
  assert.ok(jsx.includes("prepared={!direct&&(!introVisible||briefingReady)}"));
  assert.ok(jsx.includes("<OverswingGateBriefing run={run} embedded"));
  assert.ok(!jsx.includes("if(run.phase==='choosing_relic')return <OverswingGateBriefing"));
  assert.ok(intro.includes("oe-intro-image-shell"));
  assert.ok(css.includes("body>.oe-intro{position:fixed"));
  assert.ok(intro.includes("oe-intro-back"));
});

test('purchased Royals are equipped in the Market and summoned during gameplay',()=>{
  let progress={...EMPTY_JOURNEY_PROGRESS,lifetimeGold:350000};
  for(const id of ['K','J','Q'])progress=buyRoyal(progress,id);
  assert.deepEqual(progress.ownedRoyalIds,['K','J','Q']);
  assert.deepEqual(progress.equippedRoyalIds,['K','J','Q']);
  const run=startJourney(8127,progress.lifetimeGold,1,progress.ownedRoyalIds);
  assert.deepEqual(run.equippedRoyals,['K','J','Q']);
  assert.equal(run.encounter.engineState.deal.royalQueue.length,3);
  assert.equal(run.encounter.engineState.deal.hand.filter(id=>id>=40).length,0);
  const jsx=read('OverswingJourney.jsx');
  const coordinator=read('overswingJourney.js');
  assert.match(jsx,/resetJourneyAtLevel\(progress,run,level,Date\.now\(\),hero\)/);
  assert.match(coordinator,/settled\.equippedRoyalIds/);
  assert.match(read('OverswingMarket.jsx'),/UNEQUIP/);
});

test('campaign tools use dedicated navigation icons without a legacy practice route',()=>{
  const jsx=read('OverswingJourney.jsx');
  assert.doesNotMatch(jsx,/quickRestart|view==='quick'|PRACTICE/);
  for(const symbol of ['heroes','trials','codex','market']){
    assert.ok(jsx.includes('<Insignia kind="'+symbol+'"/>'));
  }
  assert.ok(jsx.includes('access.market&&<button'));
  assert.ok(!jsx.includes('Market unlocks at Level 6'));
  assert.ok(jsx.includes("setView('market')"));
});
