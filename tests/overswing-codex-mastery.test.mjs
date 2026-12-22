import test from 'node:test';
import assert from 'node:assert/strict';
import {builds,chronicle} from '../src/premium/codex.js';
import {HEROES} from '../src/external/overswingEncounters.js';
import {EMPTY_JOURNEY_PROGRESS as initial,restoreJourneyProgress,startJourney,stepJourney} from '../src/external/overswingJourney.js';

const load=profile=>restoreJourneyProgress(JSON.parse(JSON.stringify(profile)));
const start=()=>startJourney(749,3000,13,[],{campaign:true,heroId:'warden'});
const bank=(run,W)=>{
  const d=run.encounter.engineState.deal;
  Object.assign(d,{plays:2,pot:[8,9],W,S:-1});
  return stepJourney(run,{type:'PLAY',action:{type:'bank'}});
};

test('each complete set remembers its strongest settled BANK, independent of earnings and reloads',()=>{
  const {ids,name}=builds[0];
  const old={...initial,codex:{found:[name],stats:{},unrelated:123}};
  const r={...start(),relicIds:ids};
  const pending=chronicle(old,r,600);
  assert.equal(pending.codex.bestBanks,undefined);
  const first=bank(r,7);
  const a=chronicle(pending,first,600);
  assert.equal(a.codex.bestBanks[name].points,first.encounter.engineState.lastAction.points);
  assert.equal(chronicle(a,first,600),a);
  const second=bank(first,18);
  const b=load(chronicle(a,second,600));
  assert.deepEqual(b.codex.bestBanks,{[name]:{points:second.encounter.engineState.lastAction.points,mode:'campaign',level:13}});
  assert.equal(b.codex.unrelated,123);
  assert.equal(b.codex.stats[ids[0]].count,1);
  assert.equal(chronicle(b,first,600),b);
  const broken=chronicle(b,bank({...start(),runId:'second',relicIds:ids.slice(0,2)},100),9000);
  assert.deepEqual(broken.codex.bestBanks,b.codex.bestBanks);
});

test('campaign victory with a charged Warden earns one chapter mark even without relics',()=>{
  let r=start();
  for(let g=0;g<3;g++){
    if(g)r=stepJourney(r,{type:'SKIP_RELIC'});
    assert.equal(r.encounterIndex,g);
    r=bank(r,1000);
    r=stepJourney(r,{type:'FINISH_GATE'});
  }
  assert.equal(r.phase,'won');
  const p=load(chronicle(initial,r,0));
  assert.deepEqual(p.codex.mastery,{warden:['III']});
  assert.equal(chronicle(p,r,0),p);
  assert.equal(p.lifetimeGold,initial.lifetimeGold);
});

test('hero challenges require the full ability on the winning boss attempt of each late chapter',()=>{
  let p=initial;
  for(const hero of HEROES){
    const r={...start(),heroId:hero.id,phase:'won',encounterIndex:2,encounter:{challenge:{heroCount:hero.limit}}};
    for(const change of [{phase:'retry_offer'},{phase:'lost'},{phase:'playing'},{levelNumber:12},
      {mode:'daily'},{mode:'endless'},{encounterIndex:1},{encounter:{challenge:{heroCount:hero.limit-1}}}])
      assert.equal(chronicle(p,{...r,...change},0),p);
    for(const levelNumber of [13,19,25])p=load(chronicle(p,{...r,levelNumber},0));
    assert.equal(chronicle(p,{...r,levelNumber:30},0),p);
  }
  assert.deepEqual(p.codex.mastery,{warden:['III','IV','V'],oracle:['III','IV','V'],reaper:['III','IV','V']});
});
