import {bosses} from './campaignBalance.js';
import plan from './curse-plan.json' with {type:'json'};

// Snapshot the schedule when a level starts. Older in-flight saves keep their rules.
export function campaignCurse(level, options) {
  if (!options.campaign || (options.mode && options.mode !== 'campaign')) return null;
  return options.bossConfig === undefined ? plan[level] : options.bossConfig;
}

export function targetPercent(run, index) {
  // Keep the finale's first two attempts intact. Ease each gate independently.
  if (run.campaign && run.mode==='campaign' && run.levelNumber===30 && run.bossConfig?.ease) {
    const defeats=run.gateLosses?.[index] || 0;
    if (defeats>=4) return 75;
    if (defeats>=2) return 85;
  }
  return bossConfig(run,index)?.percent ?? 100;
}

// All counters live on the deal and restart with the attempt.
export const CURSES = Object.freeze([
  'abyss', 'heavy', 'scale', 'walls', 'heat', 'greed',
  'chains', 'clock', 'scar', 'crown', 'offering'
]);

export function bossConfig(run, index) {
  if(run.balance71)return index===2&&bosses[run.levelNumber]?{id:bosses[run.levelNumber][0],fixed:true}:null;
  if (run.mode !== 'campaign' || !run.campaign || run.levelNumber < 16 || index !== 2) return null;
  const config = run.bossConfig;
  if (!config || !CURSES.includes(config.id)) return null;
  if (config.percent !== undefined && (!Number.isInteger(config.percent) || config.percent < 1 || config.percent > 200)) return null;
  if (config.ease && run.gateLosses?.[index]>=2) return {id:null,percent:90};
  return config;
}

export function curseDeal(state, config) {
  if(state.deal.multiplierCap===12&&config?.id==='hunger')state={...state,deal:{...state.deal,royalQueue:[]}};
  if (!config?.id) return state;
  const d = state.deal;
  const locked = config.id === 'chains' ? 2 : 0;
  // Keep the physical order. Locked cards remain on top of the draw pile.
  const hand = d.hand.slice(0, d.hand.length - locked);
  return {...state, deal:{...d, hand, pos:d.pos-locked, handCap:d.handCap-locked,
    curse:{id:config.id,fixed:config.fixed, moves:0, heat:0, scars:0, locked}}};
}

// Read-only hints for the dial, card forecast, slot, coin or candle animation.
export function curseView(d, rules) {
  const {id, moves, heat, locked, scars} = d.curse || {};
  const range = rules.snapLimit ?? 10;
  if(id==='press'){
    const r=Math.max(6,10-Math.floor(moves/3));
    return {id,left:-r,right:r,zero:0,minSwing:1,decay:10,extraTax:0,moves};
  }
  const loss = id==='walls' ? Math.min(4,Math.floor(moves/6)) : id==='heat' ? heat : 0;
  const radius = Math.max(6,range-loss);
  return {
    id, left:id==='scale' ? -(range-2) : -radius,
    right:id==='scale' ? range+2 : radius,
    zero:id==='abyss' ? 1 : 0, minSwing:id==='heavy' ? 3 : 1,
    locked, scars, heat, moves,
    flipsUntilBell:id==='bell' ? 3-d.bellCount : null,
    banks:id==='offering' ? 3-d.bankCount : null,
    remaining:id==='clock' ? 22-moves : null,
    extraTax:id==='greed' ? Math.min(20,d.bankCount*5) : 0,
    decay:id==='crown' ? 20 : 10
  };
}

export function bossCue(view) {
  switch(view.id){
    case 'four': return '4 = ×1';
    case 'press': return view.right===6 ? 'WALLS SET' : 'WALLS IN '+(3-view.moves%3);
    case 'bell': return view.flipsUntilBell===1 ? 'FLIP RESETS' : 'BELL IN '+view.flipsUntilBell;
    case 'hunger': return 'NO ROYALS';
    case 'chains': return view.locked+' LOCKED';
    case 'clock': return view.remaining ? view.remaining+(view.remaining===1?' MOVE':' MOVES') : 'BANK NOW';
    default: return '';
  }
}

export const fourReset = position => Math.abs(position)===4;

export function forecast(view, position, move) {
  const next=position+move;
  const snap=next<view.left || next>view.right;
  const S=Math.abs(next)<=view.zero ? 0 : next;
  return {S, snap, resetsFour:view.id==='four' && !snap && fourReset(S), crossed:!snap && position*S<0,
    earnsSwing:!snap && position*S<0 && Math.abs(position)>=view.minSwing};
}

export function curseAfter(d, a) {
  const c=d.curse;
  if (!c || !['flip','steer'].includes(a.type)) return;
  c.moves++;
  if (c.id==='heat') c.heat=a.type==='flip' ? Math.min(2,c.heat+1) : 0;
  if (c.locked && !c.fixed && a.swung) {
    c.locked--;
    d.handCap=Math.min(d.startingCapacity,d.handCap+1);
  }
  if (c.id==='scar' && a.snap && !a.shielded && c.scars<2 && d.handCap>2) {
    c.scars++;
    d.handCap--;
    // A blind FLIP can SNAP with a full hand. Break the last ordinary card first.
    if (d.hand.length>d.handCap) {
      const index=d.hand.findLastIndex(x=>x<40);
      const [lost]=d.hand.splice(index,1);
      d.discard.push(lost);
      a.scarDrop=lost;
    }
  }
}

export const clockExpired = d => d.curse?.id === 'clock' && d.curse.moves >= 22;

export function rangeLabel({left,right}) {
  return -left===right ? '←'+right+'→' : '←'+(-left)+' / '+right+'→';
}
export const nearEdge = (view,n) => n<=view.left+2 || n>=view.right-2;
export const dialExtent = (view,limit) => view.id==='scale' ? view.right : limit;
