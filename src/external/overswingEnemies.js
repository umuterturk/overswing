// Each level is a three-gate fight against one named opponent.
// Positions on the square texture, in percent. Keep the light attached to
// each face as the portrait scales from a small HUD inset to the full stage.
const lights=[
  [57,22,67,23,'iron'],[55,32,65,32,'spirit'],[50,28,61,28,'beast'],
  [45,30,57,30,'fire'],[48,26,61,26,'beast'],[50,23,60,24,'spirit'],
  [50,16,60,17,'iron'],[47,28,58,31,'spirit'],[47,16,60,17,'beast'],
  [47,24,56,24,'fire'],[52,29,61,30,'iron'],[48,24,56,24,'fire'],
  [53,30,63,31,'iron'],[47,28,56,28,'spirit'],[56,29,64,29,'spirit'],
  [44,30,55,30,'iron'],[52,24,61,24,'spirit'],[58,10,63,10,'beast'],
  [54,29,68,29,'beast'],[58,22,68,22,'beast'],[55,19,63,19,'spirit'],
  [49,10,58,10,'iron'],[60,17,70,17,'fire'],[49,17,57,17,'iron'],
  [43,16,52,16,'spirit'],[46,26,56,26,'fire'],[46,27,58,27,'spirit'],
  [52,23,64,24,'beast'],[49,27,58,27,'fire'],[46,26,53,26,'iron']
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
  ['CROWN OF ASHES','Only one flame survives.'],
  ['BELL DIVER','I heard your village calling from below.'],
  ['THE DROWNED','There is room on my crew for one more.'],
  ['THE RINGER','One toll for every hearth gone cold.'],
  ['SUNKEN CHOIR','Sing with us. Spend your last breath.'],
  ['WIDOW IN BLUE','My love went looking for that flame.'],
  ['GREAT LEVIATHAN','A spark. A morsel.'],
  ['IRON HOUND','It knows the scent of a stolen flame.'],
  ['BRIDGE TROLL','One ember will buy you passage.'],
  ['THE HANGMAN','A single thread holds up the bridge.'],
  ['CHAINED GIANT','I held this span before your sun was born.'],
  ['LINKSMITH','I forged the chains that bind the sun.'],
  ['MASTER OF KEYS','The last lock opens from within.'],
  ['PALE HERALD','I announce the last of the living.'],
  ['WAX KNIGHT','Our king gave me one candle for a heart.'],
  ['VEILED QUEEN','I saw your home in the mirror. Still dark.'],
  ['COURT OF CROWS','We will pick the gold from your bones.'],
  ['RED USURPER','Kneel. It makes the crown fit better.'],
  ['PENDULUM KING','My clock stops when the last fire dies.']
].map(([name,line],i)=>Object.freeze({level:i+1,name,line,art:'enemies/rival-'+String(i+1).padStart(2,'0')+'.webp',
  lights:Object.freeze(lights[i])})));
export const opponentForLevel=level=>OVERSWING_ENEMIES[level-1]||OVERSWING_ENEMIES[0];
