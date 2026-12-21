// Each level is a three-gate fight against one named opponent.
// Positions on the square texture, in percent. Keep the light attached to
// each face as the portrait scales from a small HUD inset to the full stage.
const lights=[
  [57,22,67,23,'iron'],[55,32,65,32,'spirit'],[50,28,61,28,'beast'],
  [45,30,57,30,'fire'],[48,26,61,26,'beast'],[50,23,60,24,'spirit'],
  [50,16,60,17,'iron'],[47,28,58,31,'spirit'],[47,16,60,17,'beast'],
  [47,24,56,24,'fire'],[52,29,61,30,'iron'],[48,24,56,24,'fire']
];
export const OVERSWING_ENEMIES=Object.freeze([
  ['THE ASH BUTCHER','No one leaves the furnace whole.'],
  ['CINDER WRAITH','Your fear is fuel.'],
  ['THE IRON GOAT','Its horns remember every defeat.'],
  ['THE FLAMEBOUND','Even death cannot cool its blood.'],
  ['THE TOLLKEEPER','Every escape has its price.'],
  ['BONE HOARDER','It collects what others lose.'],
  ['CHAIN WARDEN','The gates obey its chains.'],
  ['THE SCARLET DEALER','One more wager. One more soul.'],
  ['THE COLLECTOR','Nothing you bank is forgotten.'],
  ['FIRE JAILER','The walls have begun to breathe.'],
  ['LAST EXECUTIONER','The blade waits for everyone.'],
  ['CROWN OF ASHES','Only one flame survives.']
].map(([name,line],i)=>Object.freeze({level:i+1,name,line,art:'enemies/rival-'+String(i+1).padStart(2,'0')+'.webp',
  lights:Object.freeze(lights[i])})));
export const opponentForLevel=level=>OVERSWING_ENEMIES[level-1]||OVERSWING_ENEMIES[0];
