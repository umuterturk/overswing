import {rangeLabel} from './overswingCurses.js';

// Persistent, Candy-Crush-style route: each node is one three-gate journey.
// Constraints are level-wide and displayed before entry; no hidden difficulty.
const stages=[
  ['first_ember','FIRST EMBER','Learn the fire',{}],
  ['short_fuse','SHORT FUSE','A smaller hand',{maxHandSize:7}],
  ['narrow_path','NARROW PATH','Stay within 9 on each side',{snapLimit:9}],
  ['flip_discipline','FLIP DISCIPLINE','Only 18 FLIPs',{maxFlips:18}],
  ['toll_bridge','TOLL BRIDGE','BANK pays a 5% toll',{bankTax:5}],
  ['tight_grip','TIGHT GRIP','Start with 6 cards',{maxHandSize:6}],
  ['iron_walls','IRON WALLS','Limit of 8 on each side',{snapLimit:8}],
  ['scarce_chances','SCARCE CHANCES','Only 14 FLIPs',{maxFlips:14}],
  ['high_toll','HIGH TOLL','BANK pays a 10% toll',{bankTax:10}],
  ['fire_cage','FIRE CAGE','Small hand and tight swing',{maxHandSize:6,snapLimit:9}],
  ['final_wager','FINAL WAGER','FLIP capped; BANK taxed',{maxFlips:14,bankTax:10}],
  ['last_light','LAST LIGHT','Master all constraints',{maxHandSize:6,snapLimit:8,maxFlips:12,bankTax:15}],
  // The Sunken Bells. Reward deep crossings and precise landings.
  ['low_tide','LOW TIDE','Into cold water',{snapLimit:9,maxHandSize:7}],
  ['ship_grave','SHIP GRAVE','Drowned decks',{maxFlips:15,bankTax:5}],
  ['brass_depths','BRASS DEPTHS','Find the lost bell',{snapLimit:8,maxHandSize:7}],
  ['echo_vault','ECHO VAULT','Follow the harmony',{maxHandSize:6,maxFlips:16}],
  ['salt_veil','SALT VEIL','Near the surface',{maxHandSize:7,bankTax:15,snapLimit:9}],
  ['black_tide','BLACK TIDE','Outrun the jaws',{snapLimit:8,maxFlips:14,bankTax:5}],
  // The Chain Bridge. Alternate moves and manage small hands.
  ['scent_of_ash','SCENT OF ASH','Break the trail',{maxHandSize:6,maxFlips:15}],
  ['iron_span','IRON SPAN','Pay the toll',{maxHandSize:7,bankTax:15}],
  ['slipknot','SLIPKNOT','The rope tightens',{snapLimit:8,maxHandSize:6}],
  ['stone_heart','STONE HEART','Wake the colossus',{maxFlips:13,maxHandSize:6,bankTax:5}],
  ['chain_forge','CHAIN FORGE','Strike in rhythm',{snapLimit:9,maxFlips:15,bankTax:10}],
  ['lock_and_key','LOCK AND KEY','Break the last link',{snapLimit:8,maxHandSize:6,maxFlips:13}],
  // The Last Throne. Mix specialist builds and limited resources.
  ['royal_summons','ROYAL SUMMONS','Enter the court',{maxHandSize:7,maxFlips:14,bankTax:10}],
  ['wick_and_blade','WICK AND BLADE','Melt the armor',{snapLimit:8,maxFlips:13}],
  ['mirror_hall','MIRROR HALL','Cross the glass',{snapLimit:9,maxHandSize:6,bankTax:15}],
  ['black_feast','BLACK FEAST','Scatter the flock',{maxHandSize:6,maxFlips:13,bankTax:10}],
  ['stolen_crown','STOLEN CROWN','Defy the pretender',{snapLimit:8,maxHandSize:6,bankTax:10}],
  ['the_last_flame','THE LAST FLAME','Bring the fire home',{snapLimit:8,maxHandSize:6,maxFlips:12,bankTax:15}]
];
export const CAMPAIGN_LEVELS=Object.freeze(stages.map(([id,title,subtitle,rules],i)=>Object.freeze({
  id,number:i+1,title,subtitle,rules:Object.freeze(rules),
  // Mild increase; the rule changes are the main progression, not target inflation.
  targetScale:1+i*0.015
})));
export const campaignLevel=number=>CAMPAIGN_LEVELS[number-1]||null;
export const campaignNextLevel=cleared=>{
  const clearedSet=new Set(cleared||[]);
  if(clearedSet.has('last_flame_v1'))clearedSet.add(CAMPAIGN_LEVELS[0].id);
  return CAMPAIGN_LEVELS.find(level=>!clearedSet.has(level.id))?.number||CAMPAIGN_LEVELS.length;
};
export function campaignRuleLabels(level,curse){
  if(!level)return [];
  const r=level.rules,labels=[];
  if(r.maxHandSize)labels.push('HAND '+r.maxHandSize);
  if(curse?.id==='scale'||r.snapLimit){
    const limit=r.snapLimit||10, offset=curse?.id==='scale'?2:0;
    labels.push('LIMIT '+rangeLabel({left:-limit+offset,right:limit+offset}));
  }
  if(r.maxFlips)labels.push('FLIP ≤'+r.maxFlips);
  if(r.bankTax)labels.push('BANK TAX '+r.bankTax+'%');
  return labels.length?labels:['STANDARD RULES'];
}

// First-attempt calibration. Flip caps and narrower bounds reduce the
// attainable pot, so a harder level can have a lower nominal goal.
const milestones=[
  null,null,
  [700,850,950,15], [730,880,965,20], [660,750,830,25], [900,1010,1100,30],
  [930,1100,1300,35], [850,990,1130,40], [755,890,1020,45],
  [980,1240,1550,55], [975,1230,1520,60], [890,1100,1340,65], [720,875,1020,35],
  [1140,1350,1650,55], [1080,1260,1510,60], [1040,1220,1470,45],
  [1040,1270,1550,65], [970,1180,1400,55], [1000,1220,1440,50],
  [1050,1260,1470,55], [1150,1380,1620,65], [960,1180,1430,55],
  [1030,1230,1470,60], [1060,1250,1480,60], [920,1110,1320,50],
  [1140,1340,1600,70], [1030,1250,1500,60], [1140,1370,1670,65],
  [990,1200,1390,60], [1080,1300,1570,65], [900,1120,1430,55]
];
export const campaignGoal=(level,gateIndex)=>milestones[level]?.[gateIndex];
export const bossPenalty=level=>milestones[level]?.[3]??200;
