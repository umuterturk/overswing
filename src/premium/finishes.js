import { CAMPAIGN_LEVELS } from '../external/overswingCampaign.js';

export const FINISHES = Object.freeze([
  { id:'original', name:'Forge Ivory', price:0 },
  { id:'frost', name:'Sunken Silver', price:12000 },
  { id:'imperial', name:'Imperial Gold', price:28000 },
  { id:'dawn', name:'First Dawn', price:0, reward:CAMPAIGN_LEVELS.at(-1).id },
].map(Object.freeze));

export function ownsFinish(profile, finish) {
  if (finish.reward) return !!profile.clearedChapterIds?.includes(finish.reward);
  return !finish.price || (Array.isArray(profile.ownedFinishes) && profile.ownedFinishes.includes(finish.id));
}

// Recheck ownership and current funds inside the state update. Two approvals
// for the same finish cannot double-charge the campaign wallet.
export function equipFinish(profile, id, { locked=false, confirmed=false }={}) {
  const finish=FINISHES.find(f=>f.id===id);
  if (!finish) return profile;
  if (ownsFinish(profile,finish))
    return profile.finishId===id ? profile : {...profile, finishId:id};
  if (locked || !confirmed || finish.reward || !Number.isSafeInteger(profile.lifetimeGold)
    || profile.lifetimeGold<finish.price) return profile;
  const owned=Array.isArray(profile.ownedFinishes)?profile.ownedFinishes:[];
  return {...profile, finishId:id, ownedFinishes:[...owned,id],
    lifetimeGold:profile.lifetimeGold-finish.price};
}
