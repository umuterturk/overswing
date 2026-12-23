// Small state labels for the equipped relics. An empty label means passive.
export function relicStatus(id,d,uses={}){
  const r=d.relicState||{};
  switch(id){
    case 'steady_hand':case 'jackpot_spark':case 'vault_seal':case 'swing_coil':
    case 'mirror_shard':case 'phoenix_heart':case 'philosophers_stone':
      return uses[id]?'USED':'';
    case 'bloodlust':return ((r.flips||0)%3)+'/3';
    case 'burning_fuse':return r.fuseUsed?'USED':'';
    case 'heart_of_the_furnace':return r.furnaceUsed?'USED':(r.flips||0)>=4?'READY':(r.flips||0)+'/4';
    case 'twin_blades':return ((r.crosses||0)%2)+'/2';
    case 'executioners_rhythm':return r.rhythmUsed?'USED':(r.crosses||0)+'/3';
    case 'compound_interest':return '+'+Math.min(d.bankCount*5,20)+'%';
    case 'smugglers_pocket':return d.bankCount>=2?'USED':d.bankCount+'/2';
    case 'golden_idol':return (d.bankCount%3)+'/3';
    case 'bone_collector':return (r.bones||0)+'/3';
    case 'vengeful_spirit':return r.vengeance?'READY':'';
    case 'royal_bloodline':return '+'+(r.lineage?.length||0)*10+'%';
    case 'crimson_resonance':return (d.resonancePoints||0)+'/12';
    case 'the_black_sun':return r.sunUsed?'USED':r.sun?'READY':'';
    default:return '';
  }
}

// All effect counters live on the deal so a suspend, restore or replay is exact.
// Only the copied deal is mutated. Gate counters survive a BANK, pot counters
// reset on a BANK or a real loss, and a shield only breaks consecutive actions.
export function startRelicAction(d,action){
  d.relicState={...d.relicState};
  const r=d.relicState;
  if(action.type!=='flip')r.flips=0;
  if(action.type!=='steer')r.crosses=0;
}

export function bankCapacity(d,rules){
  if(!d.handCap)return 0;
  const capacity=Math.max(2,d.handCap-(rules.bankCapacityLoss??1));
  if(d.bankCount===1&&rules.relicIds?.includes('smugglers_pocket'))
    return Math.min(d.startingCapacity??d.handCap+1,capacity+1);
  return capacity;
}

// The BANK preview and the actual settlement use the same calculation.
// Percentage boosts stack additively with Crown. A small BANK gets its
// flat top-up only after the tax is applied.
export function settleBank(d,base,crown,rules,triggered){
  const ids=rules.relicIds;
  let bonus=crown;
  function boost(id,percent){
    if(percent&&ids?.includes(id)){
      bonus+=percent;
      triggered?.push(id);
    }
  }
  boost('devils_bargain',rules.balance71?30:25);
  boost('compound_interest',Math.min(d.bankCount*5,20));
  if(!rules.balance71)boost('golden_idol',d.bankCount%3===2?50:0);
  boost('royal_bloodline',(d.relicState?.lineage?.length||0)*10);
  let gross=Math.floor(base*(100+bonus)/100);
  const tax=Math.ceil(gross*rules.bankTax/100);
  if(base>0&&gross-tax<150&&ids?.includes('merchants_coin')){
    gross+=rules.balance71?55:20;
    triggered?.push('merchants_coin');
  }
  return {gross,gain:gross-tax};
}

export function addLineage(d,rank,ids,triggered){
  if(!rank||!ids.includes('royal_bloodline'))return;
  const lineage=d.relicState.lineage||[];
  if(lineage.includes(rank))return;
  d.relicState.lineage=[...lineage,rank];
  if(!triggered.includes('royal_bloodline'))triggered.push('royal_bloodline');
}

export function safeRelicMove(d,before,ids,move,triggered){
  const {flip,crossed,zero,rank,value,discarded}=move;
  const r=d.relicState;
  const has=id=>ids.includes(id);
  let points=0;
  if(flip){
    r.flips=(r.flips||0)+1;
    if(has('bloodlust')&&r.flips%3===0){
      points+=d.multiplierCap?9:4;
      triggered.push('bloodlust');
    }
    if(has('heart_of_the_furnace')&&r.flips===5&&!r.furnaceUsed){
      points+=value;
      r.furnaceUsed=true;
      triggered.push('heart_of_the_furnace');
    }
    if(has('burning_fuse')&&!zero&&!crossed&&d.W<before.W&&!r.fuseUsed){
      d.W=before.W;
      r.fuseUsed=true;
      triggered.push('burning_fuse');
    }
  }else{
    r.crosses=crossed?(r.crosses||0)+1:0;
    if(crossed){
      if(has('twin_blades')&&r.crosses%2===0){
        points+=d.multiplierCap?8:5;
        triggered.push('twin_blades');
      }
      if(has('sharpened_edge')&&Math.abs(before.S)>=7){
        points+=3;
        triggered.push('sharpened_edge');
      }
      if(has('executioners_rhythm')&&r.crosses===3&&!r.rhythmUsed){
        d.jackpotFactor++;
        r.rhythmUsed=true;
        triggered.push('executioners_rhythm');
      }
      if(has('queens_gambit')&&rank==='Q'){
        d.W+=d.multiplierCap?2:1;
        if(!d.multiplierCap)points+=4;
        triggered.push('queens_gambit');
      }
    }
    if(discarded&&has('bone_collector')){
      r.bones=((r.bones||0)+1)%3;
      if(!r.bones){
        points+=4;
        triggered.push('bone_collector');
      }
    }
    addLineage(d,rank,ids,triggered);
  }
  if(zero){
    if(has('hollow_bell')){
      points+=d.multiplierCap?15:6;
      triggered.push('hollow_bell');
    }
    if(has('philosophers_stone')&&!r.stoneUsed){
      // Prefer SWING, then FLIP, then JACKPOT on equal factors.
      const highest=Math.max(before.W+1,before.flipFactor,before.jackpotFactor);
      if(highest===before.W+1)d.W=before.W;
      else if(highest===before.flipFactor)d.flipFactor=highest;
      else d.jackpotFactor=highest;
      r.stoneUsed=true;
      triggered.push('philosophers_stone');
    }
    if(has('the_black_sun')&&!r.sunUsed)r.sun=true;
  }
  if(crossed){
    if(r.sun){
      d.jackpotFactor+=2;
      r.sun=false;
      r.sunUsed=true;
      triggered.push('the_black_sun');
    }
    if(r.vengeance){
      d.W++;
      r.vengeance=false;
      triggered.push('vengeful_spirit');
    }
  }
  if(points)d.relicPoints=(d.relicPoints||0)+points;
  return points;
}

// Called after clearing the pot. The discarded pile already contains both
// the old pot and the SNAP card, so recovery moves a card, never copies it.
export function finishRelicPot(d,before,ids,action,lostPot,triggered){
  const r=d.relicState;
  r.flips=r.crosses=0;
  if(action.shielded)return;
  r.fuseUsed=r.furnaceUsed=r.rhythmUsed=r.sun=r.sunUsed=false;
  if(!action.snap)return;
  if(ids.includes('vengeful_spirit'))r.vengeance=true;
  if(ids.includes('grave_robber')&&d.hand.length<d.handCap){
    const card=before.pot.findLast(id=>id<40);
    if(card!=null){
      d.discard.splice(d.discard.lastIndexOf(card),1);
      d.hand.push(card);
      action.recoveredCard=card;
      triggered.push('grave_robber');
    }
  }
  let recovered=0;
  if(ids.includes('ashen_remains')&&lostPot>=4){
    recovered+=Math.min(10,Math.floor(lostPot/4));
    triggered.push('ashen_remains');
  }
  if(ids.includes('phoenix_heart')&&!r.phoenixUsed){
    recovered+=Math.min(20,Math.floor(lostPot/2));
    if(!d.multiplierCap)d.W=Math.min(1,before.W);
    r.phoenixUsed=true;
    triggered.push('phoenix_heart');
  }
  if(recovered){
    d.relicPoints=Math.min(24,Math.floor(lostPot*0.6),recovered);
    action.recoveredBase=d.relicPoints;
  }
}
