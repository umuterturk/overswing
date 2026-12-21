import {rank,seeded,shuffle,signed} from '../external/engines.js';

const safeOpening=[0,0,5,3,2,1];

// Build once, before any moves. Refills and future FLIPs share the remaining
// physical deck. No random calls or card substitutions during play.
export function campaignDeck(seed,level,size,recovery=null){
  if(!recovery&&(level<2||level>8))return undefined;
  const rng=seeded(seed),cards=Array.from({length:40},(_,i)=>i);
  const roll=rng();
  const minority=!recovery&&level===2?(roll<.7?3:roll<.95?2:1):null;
  const minimum=recovery?.minimum??[0,0,0,3,2,2,1,1,1][level];
  const length=recovery?.length??(safeOpening[level]||0);
  for(let attempt=0;attempt<100;attempt++){
    let deck=shuffle(cards,rng);
    if(minority!==null){
      const positive=rng()<.5?minority:size-minority;
      const red=deck.filter(c=>c<20),black=deck.filter(c=>c>=20);
      const hand=shuffle([...red.splice(0,positive),...black.splice(0,size-positive)],rng);
      deck=[...hand,...shuffle([...red,...black],rng)];
    }
    const hand=deck.slice(0,size);
    const plus=hand.filter(id=>id<20).length;
    const small=Math.min(plus,size-plus);
    if(minority!==null?small!==minority:small<minimum)continue;
    if((recovery||level<=5)&&(!hand.some(id=>rank(id)<=4)||!hand.some(id=>rank(id)>=7)))continue;
    // Draw two safe steps, then strict crossings. Mirror both directions
    // and vary ranks and suits so the player cannot memorize a fixed order.
    const direction=rng()<.5?-1:1;
    let position=0;
    for(let j=0;j<length;j++){
      const start=size+j;
      const at=deck.findIndex((id,i)=>{
        if(i<start)return false;
        const next=position+signed(id)*direction;
        if(!j)return next>=2&&next<=5;
        if(j===1)return next>=6&&next<=8&&next>position;
        if(j===2)return next<0&&next>=-3;
        if(j===3)return next>=2&&next<=6;
        return next>position&&next<=Math.min(9,recovery?.limit??10);
      });
      if(at<0)break;
      [deck[start],deck[at]]=[deck[at],deck[start]];
      position+=signed(deck[start])*direction;
      if(j===length-1)return deck;
    }
    if(!length)return deck;
  }
  // Deterministic fallback, even if every sampled prefix was rejected.
  const plus=minority??Math.floor(size/2);
  const hand=[0,9,1,3,5,7].slice(0,plus).concat([29,20,21,22,23,24].slice(0,size-plus));
  const fixed=[...hand,...[12,13,28,15,11].slice(0,length)];
  return [...fixed,...shuffle(cards.filter(c=>!fixed.includes(c)),rng)];
}

// Only count completed losses on this gate. Higher levels keep one unaided replay.
export function recoveryTier(level,losses){
  if(level<2||!Number.isSafeInteger(losses)||losses<=0)return 0;
  return Math.min(4,Math.max(0,losses-(level>=9?1:0)));
}

// Prefer hands with several possible safe crossings, and a varied supply of
// signs in the rest of the deck. Bounded work at deal time, even on mobile.
function opportunity(deck,size,limit,tier){
  const hand=deck.slice(0,size).map(signed);
  let value=0;
  for(const position of [-6,-3,3,6]){
    const choices=hand.filter(v=>position*(position+v)<0&&Math.abs(position+v)<=limit);
    value+=Math.min(2,choices.length)*3;
  }
  for(let i=size;i<deck.length;i+=6){
    const group=deck.slice(i,i+6);
    const positive=group.filter(id=>id<20).length;
    value+=Math.min(positive,group.length-positive);
  }
  // Reward back-to-back crossing pairs without forcing an alternating deck.
  if(tier>=3)for(let i=size+1;i<deck.length;i++){
    const a=signed(deck[i-1]),b=signed(deck[i]);
    if(a*b<0&&Math.abs(b)>Math.abs(a))value++;
  }
  return value;
}

export function recoveryDeck(seed,level,size,tier,limit){
  if(!tier)return campaignDeck(seed,level,size);
  // Never shorten the level’s safe opening.
  // Level 2's 7-card ratios are only used on the original deal.
  const baseline=safeOpening[level]||0;
  const length=Math.max(baseline,[0,0,2,4,5][tier]);
  const rng=seeded(seed);
  let best,score=-Infinity;
  for(let i=0;i<[0,2,4,10,16][tier];i++){
    const deck=campaignDeck(Math.floor(rng()*4294967296),level,size,{length,
      minimum:tier===1?Math.min(3,Math.floor(size/2)):Math.floor(size/2),limit});
    const quality=opportunity(deck,size,limit,tier);
    if(quality>score){best=deck;score=quality;}
  }
  return best;
}
