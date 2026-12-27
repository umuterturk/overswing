// The ruleset is attached to a new campaign run. Existing runs finish on their original targets.
export const targets=[
  null, [12, 100, 450], [570, 740, 775], [625, 850, 910], [670, 970, 1020],
  [700, 1040, 1480], [640, 950, 1030], [710, 1120, 1175], [750, 1300, 1360], [710, 1050, 1150],
  [790, 1410, 1660], [780, 1280, 1350], [830, 1320, 1380], [885, 1450, 1510], [930, 1600, 1710],
  [990, 1730, 2260], [965, 1575, 1680], [940, 1500, 1640], [885, 1290, 1500], [1030, 1720, 1880],
  [1060, 1800, 2220], [1030, 1700, 1900], [1000, 1650, 1840], [1060, 1790, 1950], [1090, 1800, 1980],
  [1100, 1930, 2490], [1050, 1660, 1960], [1050, 1740, 1980], [940, 1450, 1750], [1100, 1820, 2030],
  [1200, 1990, 1820]
];
export const stageRules=[null,{}, {maxHandSize:7},{snapLimit:9},{maxFlips:18},{},
  {maxHandSize:6},{snapLimit:8},{maxFlips:14},{snapLimit:7},{},
  {bankTax:10},{maxHandSize:6},{snapLimit:8},{maxFlips:14},{},
  {maxHandSize:7},{bankTax:15},{snapLimit:7},{maxFlips:13},{},
  {snapLimit:9},{maxHandSize:6},{maxFlips:12},{snapLimit:8},{},
  {bankTax:10},{maxHandSize:6},{snapLimit:7},{maxFlips:12},{}];
export const bosses={
  5:['four','Landing on either 4 also clears multipliers.'],
  10:['press','Walls close every 3 moves.'],
  15:['bell','Every third FLIP clears FLIP and jackpot bonuses.'],
  20:['hunger','No Royal summons.'],
  25:['chains','Two hand slots stay locked.'],
  30:['clock','BANK within 22 moves.']
};
export const bonus=[0,1200,1800,2500,3200,4000,5000];
export const heroCost={warden:0,oracle:300,reaper:600};
export const summonCost={J:90,Q:210,K:420};
export const relicCost={common:[225,350,500],rare:[375,575,825],epic:[844,1250,1750]};
export function targetFor(level,gate,losses=0){
  return Math.round(targets[level][gate]*([100,90,65,40][losses]??25)/100);
}
export const gateGold=(level,gate)=>530+level*41+gate*140;

// One challenge per level. Declining never changes the gate's win condition.
export const missions={
  clean:['Avoid SNAP','400 gold'],two:['Win in at most 2 BANKs','Free reroll'],
  cross:['Cross zero 5 times','Half-price relic'],reserve:['Win without helpers','Free Shield'],
  big:['BANK 1,000+ points','500 gold']
};
export function missionFor(run){
  const level=run.levelNumber;
  if(!run.balance71||level<6||run.missionClaimed||run.shopForGate!==1)return null;
  const ids=level<8?['clean','two','cross','big']:Object.keys(missions);
  return ids[(run.runSeed+level*3)%ids.length];
}
export function trackMission(run,action,helper=false){
  if(!run.mission||run.encounterIndex!==1||run.retryCount)return run;
  const m={...run.mission};
  if(action?.snap)m.snaps++;
  if(action?.swung)m.crosses++;
  if(action?.type==='bank'){m.banks++;m.best=Math.max(m.best,action.points||0);}
  if(helper||action?.type==='summon')m.helped=true;
  return {...run,mission:m};
}
export function missionReward(run){
  const m=run.mission;
  if(!m||run.missionClaimed||run.encounterIndex!==1||run.retryCount)return null;
  return ({clean:!m.snaps,two:m.banks<=2,cross:m.crosses>=5,reserve:!m.helped,big:m.best>=1000})[m.id]?m.id:null;
}
