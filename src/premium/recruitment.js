import {HEROES} from '../external/overswingEncounters.js';
import {campaignNextLevel} from '../external/overswingCampaign.js';

export const rites={
  warden:{price:0,power:'Guardian',trigger:'BANK usually costs a hand slot. At 200+, the Warden saves it.',benefit:'Save one slot',sound:'forgeHit'},
  oracle:{price:6000,power:'Foresight',trigger:'Cross zero with FLIP to see the next card.',benefit:'Reveal the next card',sound:'foresight'},
  reaper:{price:12000,power:'Harvest',trigger:'STEER across zero from +6 or higher, or −6 or lower.',benefit:'Pot +3',sound:'harvest'}
};

// Before recruitment, every hero at the frontier was already playable.
// Materialize that entitlement once, before the next victory moves the frontier.
export function restoreHeroes(profile){
  if(Array.isArray(profile.ownedHeroIds))return profile;
  const level=campaignNextLevel(profile.clearedChapterIds);
  return {...profile,ownedHeroIds:HEROES.filter(h=>({warden:1,oracle:5,reaper:8})[h.id]<=level).map(h=>h.id)};
}

export function recruit(profile,id){
  const hero=HEROES.find(h=>h.id===id);
  if(!hero||campaignNextLevel(profile.clearedChapterIds)<hero.unlockLevel)return profile;
  const owned=profile.ownedHeroIds.includes(id);
  const cost=owned?0:rites[id].price;
  if(profile.lifetimeGold<cost||owned&&profile.heroId===id)return profile;
  return {...profile,heroId:id,lifetimeGold:profile.lifetimeGold-cost,
    ownedHeroIds:owned?profile.ownedHeroIds:[...profile.ownedHeroIds,id]};
}
