import {curseView,forecast} from '../src/external/overswingCurses.js';
import {mirrorAutoDirection} from '../src/external/overswingRoyals.js';
import {signed,overswingPayout} from '../src/external/engines.js';
import {journeyActions,journeyRules,
  journeyCanUseWild,starterOptions} from '../src/external/overswingJourney.js';

export const styles=['random','flip','cautious','swing','adaptive'];
function choose(run,style,rng,assisted,holdRoyal){
  const {engineState:s,effectiveTarget}=run.encounter,d=s.deal;
  const rules=journeyRules(run),limit=rules.snapLimit||10;
  const legal=journeyActions(run);
  const pick=list=>list[Math.floor(rng()*list.length)];
  const play=action=>({type:'PLAY',action});
  const wild=(wildId,index)=>({type:'USE_WILD',wildId,index});
  const has=id=>assisted&&run.levelNumber>=7&&journeyCanUseWild(run,id);
  if(style==='random'){
    const commands=legal.filter(a=>!a.direction||
      a.direction===mirrorAutoDirection(d.S,limit,d.hand[a.index],curseView(d,rules))).map(play);
    for(const id of ['shield','shuffle'])if(has(id))commands.push(wild(id));
    if(has('polarity'))d.hand.forEach((id,i)=>{if(id<40)commands.push(wild('polarity',i));});
    return pick(commands);
  }
  const find=type=>legal.find(a=>a.type===type);
  const bank=find('bank'),flip=find('flip'),summon=find('summon');
  const view=curseView(d,rules);
  const move=a=>a.direction?12*a.direction:signed(d.hand[a.index]);
  const to=a=>forecast(view,d.S,move(a)).S;
  const safeAt=x=>x>=view.left&&x<=view.right;
  const safe=legal.filter(a=>a.type==='steer'&&safeAt(to(a)));
  const cross=safe.filter(a=>to(a)*d.S<0);
  const exact=overswingPayout(s,rules),payout=exact/(rules.factor||1);
  const risk=Math.abs(d.S);
  const scout=d.scoutNext==null?null:forecast(view,d.S,signed(d.scoutNext)).S;
  const avoid=scout!==null&&!safeAt(scout);
  const adaptive=style==='adaptive';
  const profitable=style==='swing'||adaptive;
  const threshold={flip:260,cautious:120,swing:740,adaptive:1000}[style];
  if(bank&&d.T+exact>=effectiveTarget)return play(bank);
  if(summon&&!holdRoyal)return play(summon);
  if(bank&&(payout>=threshold||(d.crownBonus&&payout>=250)))return play(bank);
  if(adaptive&&flip&&scout!==null&&scout*d.S<0&&!avoid)return play(flip);
  if(cross.length&&(style!=='flip'||rng()<.52)){
    if(!profitable)return play(pick(cross));
    // Prefer positions that leave a second crossing in hand.
    const value=a=>Math.abs(to(a))+Number(adaptive&&safe.some(b=>b!==a&&
      forecast(view,to(a),move(b)).S*to(a)<0))*10;
    return play(cross.sort((a,b)=>value(b)-value(a))[0]);
  }
  if(bank&&(avoid||risk>=(style==='cautious'?4:7))&&payout>=(profitable?140:65))return play(bank);
  if(!cross.length&&d.S&&has('polarity')){
    const i=d.hand.findIndex(id=>id<40&&d.S*forecast(view,d.S,-signed(id)).S<0);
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
export function strategyCommand(run,style,rng,assisted,holdRoyal=false){
  const level=run.levelNumber;
  let cmd;
  if(run.phase==='choosing_relic'){
      const offers=run.offeredRelicIds;
      const preferred=!offers.length?null:style==='random'?offers[Math.floor(rng()*offers.length)]:
        ['swing_coil','vault_seal','steady_hand'].find(id=>offers.includes(id));
      if(run.wildRewardAvailable)cmd={type:'CHOOSE_WILD',wildId:starterOptions(level)[0]};
      else if(run.trialRelic)cmd={type:'EQUIP_TRIAL'};
      else if(assisted&&preferred)cmd={type:'BUY_RELIC',relicId:preferred};
      else cmd={type:'SKIP_RELIC'};
  }else cmd=choose(run,style,rng,assisted,holdRoyal);
  return cmd;
}
