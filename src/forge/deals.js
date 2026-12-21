import {rank,seeded,shuffle,signed} from '../external/engines.js';

// Build once, before any moves. Refills and future FLIPs share the remaining
// physical deck. No random calls or card substitutions during play.
export function campaignDeck(seed,level,size){
  if(level<2||level>8)return undefined;
  const rng=seeded(seed),cards=Array.from({length:40},(_,i)=>i);
  const roll=rng();
  const minority=level===2?(roll<.7?3:roll<.95?2:1):null;
  const minimum=[0,0,0,3,2,2,1,1,1][level];
  const length=[0,0,5,3,2,1][level]||0;
  for(let attempt=0;attempt<100;attempt++){
    let deck=shuffle(cards,rng);
    if(level===2){
      const positive=rng()<.5?minority:size-minority;
      const red=deck.filter(c=>c<20),black=deck.filter(c=>c>=20);
      const hand=shuffle([...red.splice(0,positive),...black.splice(0,size-positive)],rng);
      deck=[...hand,...shuffle([...red,...black],rng)];
    }
    const hand=deck.slice(0,size);
    const plus=hand.filter(id=>id<20).length;
    const small=Math.min(plus,size-plus);
    if(minority!==null?small!==minority:small<minimum)continue;
    if(level<=5&&(!hand.some(id=>rank(id)<=4)||!hand.some(id=>rank(id)>=7)))continue;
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
        return next>position&&next<=9;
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
