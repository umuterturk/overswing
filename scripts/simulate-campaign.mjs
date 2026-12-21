// Usage: node scripts/simulate-campaign.mjs [sample count] [first seed] [level]
// Same deals across policies. One attempt per level, no retry or deck-order information.
import {mirrorAutoDirection} from '../src/external/overswingRoyals.js';
import {signed,seeded,overswingPayout} from '../src/external/engines.js';
import {startOpening,startJourney,levelPreview,stepJourney,journeyActions,journeyRules,
  journeyCanUseWild,starterOptions,journeySeed} from '../src/external/overswingJourney.js';

const styles=['random','flip','cautious','swing','adaptive'];
const count=Number(process.argv[2]||500),first=Number(process.argv[3]||1);
function choose(run,style,rng,assisted){
  const {engineState:s,effectiveTarget}=run.encounter,d=s.deal;
  const rules=journeyRules(run),limit=rules.snapLimit||10;
  const legal=journeyActions(run);
  const pick=list=>list[Math.floor(rng()*list.length)];
  const play=action=>({type:'PLAY',action});
  const wild=(wildId,index)=>({type:'USE_WILD',wildId,index});
  const has=id=>assisted&&run.levelNumber>=7&&journeyCanUseWild(run,id);
  if(style==='random'){
    const commands=legal.filter(a=>!a.direction||
      a.direction===mirrorAutoDirection(d.S,limit,d.hand[a.index])).map(play);
    for(const id of ['shield','shuffle'])if(has(id))commands.push(wild(id));
    if(has('polarity'))d.hand.forEach((id,i)=>{if(id<40)commands.push(wild('polarity',i));});
    return pick(commands);
  }
  const find=type=>legal.find(a=>a.type===type);
  const bank=find('bank'),flip=find('flip'),summon=find('summon');
  const to=a=>d.S+(a.direction?12*a.direction:signed(d.hand[a.index]));
  const safe=legal.filter(a=>a.type==='steer'&&Math.abs(to(a))<=limit);
  const cross=safe.filter(a=>to(a)*d.S<0);
  const payout=overswingPayout(s,rules);
  const risk=Math.abs(d.S);
  const scout=d.scoutNext==null?null:d.S+signed(d.scoutNext);
  const avoid=scout!==null&&Math.abs(scout)>limit;
  const adaptive=style==='adaptive';
  const profitable=style==='swing'||adaptive;
  const threshold={flip:260,cautious:120,swing:740,adaptive:1000}[style];
  if(bank&&d.T+payout>=effectiveTarget)return play(bank);
  if(summon)return play(summon);
  if(bank&&(payout>=threshold||(d.crownBonus&&payout>=250)))return play(bank);
  if(adaptive&&flip&&scout!==null&&scout*d.S<0&&!avoid)return play(flip);
  if(cross.length&&(style!=='flip'||rng()<.52)){
    if(!profitable)return play(pick(cross));
    // Prefer positions that leave a second crossing in hand.
    const value=a=>Math.abs(to(a))+Number(adaptive&&safe.some(b=>b!==a&&
      (to(a)+to(b)-d.S)*to(a)<0))*10;
    return play(cross.sort((a,b)=>value(b)-value(a))[0]);
  }
  if(bank&&(avoid||risk>=(style==='cautious'?4:7))&&payout>=(profitable?140:65))return play(bank);
  if(!cross.length&&d.S&&has('polarity')){
    const i=d.hand.findIndex(id=>id<40&&d.S*(d.S-signed(id))<0);
    if(i>=0)return wild('polarity',i);
  }
  if(!cross.length&&risk>=4&&d.hand.length>=2&&has('shuffle'))return wild('shuffle');
  const wantFlip=flip&&(!safe.length||(!avoid&&(!risk||rng()<
    ({flip:.86,cautious:.35,swing:.68,adaptive:risk>=5?.18:.72})[style])));
  if(wantFlip){
    if(risk>=3&&payout>=30&&has('shield'))return wild('shield');
    return play(flip);
  }
  if(safe.length)return play(style==='flip'?pick(safe):
    safe.sort((a,b)=>(Math.abs(to(a))||20)-(Math.abs(to(b))||20))[0]);
  return play(bank||flip||pick(legal));
}
function attempt(seed,level,style,assisted,stats){
  let run=level===1?startOpening(seed):assisted?levelPreview('?level='+level,seed).run:
    startJourney(seed,0,level,[],{campaign:true});
  const rng=seeded(journeySeed(seed,0,'policy'));
  for(let moves=0;moves<240;moves++){
    let cmd;
    if(run.phase==='choosing_relic'){
      const offers=run.offeredRelicIds;
      const preferred=!offers.length?null:style==='random'?offers[Math.floor(rng()*offers.length)]:
        ['swing_coil','vault_seal','steady_hand'].find(id=>offers.includes(id));
      if(run.wildRewardAvailable)cmd={type:'CHOOSE_WILD',wildId:starterOptions(level)[0]};
      else if(run.trialRelic)cmd={type:'EQUIP_TRIAL'};
      else if(assisted&&preferred)cmd={type:'BUY_RELIC',relicId:preferred};
      else cmd={type:'SKIP_RELIC'};
    }else cmd=choose(run,style,rng,assisted);
    const next=stepJourney(run,cmd);
    if(next===run)throw Error(JSON.stringify({seed,level,style,cmd}));
    if(cmd.action?.type==='summon')stats.summons++;
    if(cmd.type==='USE_WILD')stats[cmd.wildId]++;
    if(next.completedEncounters.length>run.completedEncounters.length){
      const gate=run.encounterIndex;
      if(Object.keys(next.encounter.relicUses).length)stats.relics++;
      stats.reached[gate]++;
      if(next.completedEncounters.at(-1).passed)stats.cleared[gate]++;
    }
    if(['won','retry_offer','lost'].includes(next.phase))return;
    run=next;
  }
  throw Error('Move limit '+seed);
}
for(let level=Number(process.argv[4]||1);level<=Number(process.argv[4]||12);level++){
  for(const style of styles.filter(s=>!process.argv[5]||s===process.argv[5]))for(const assisted of [false,true]){
    const stats={level,style,assisted,count,reached:[0,0,0],cleared:[0,0,0],
      relics:0,summons:0,shield:0,polarity:0,shuffle:0};
    for(let i=0;i<count;i++)attempt(first+i,level,style,assisted,stats);
    console.log(JSON.stringify(stats));
  }
}
