// Optional glimpses of each rival before the fight. Keep the outcomes in story.js.
const stories = [
  // The Cold Hearth
  'The Butcher used to trade a cut of venison for a loaf still warm from the oven. Tonight he wants the oven.',
  'The Wraith slips into cold ovens to steal the last of the warmth. At Linn’s, it lingered over the smell of bread.',
  'Long before he wore the King’s iron, the Goat hauled flour over this pass. He still slows down outside the bakery.',
  'A soldier hid a coal against his heart to smuggle it home. The King had his armor welded shut before he could take it out.',
  'At the first frost, the Tollkeeper offered to keep the village fires safe. All he asked for was a spare key to every house.',
  'The Hoarder buries his prizes wherever the ground stays soft. All winter, his little graves have crept uphill in a line.',

  // The Furnace
  'The Warden was told to pull the chain until he heard the evening bell. Years ago, they took the bell down to the river.',
  'The Dealer lays out a hand for the empty chair by the fire. Linn’s good apron hangs over the back, still dusted with flour.',
  'The Collector spots a clipped coin at fifty paces. Yet he lets a gold piece roll away to catch a crumb from your coat.',
  'The Jailer knows every flame by the sound it makes. He turns a key in his chest and you hear your own kettle whistle.',
  'He sharpened his axe for thieves who raided the royal furnace. Now it falls on anyone caught carrying a warm stone home.',
  'No one remembers who first wore the crown. Each time the furnace draws breath, the ashes beneath it rise to make another king.',

  // The Sunken Bells
  'The Diver went under to mend a leak in the palace pipes. He came up just once to ask why the water was singing.',
  'The captain once brought grain upriver to your village. His ship lies on the cathedral roof, its sails still full of wind.',
  'The Ringer tunes his bells by listening at kitchen windows. One note sounds exactly like a spoon against Linn’s mixing bowl.',
  'The Choir sings through a single mouth. You hear the miller’s low hum and the clear whistle of the boy who brings the flour.',
  'She stitched a tiny bell into the hem of her husband’s coat before he went below. She’s been listening ever since.',
  'The divers chained a bell to the beast’s neck so they’d hear it coming. In the dark it learned to swim without a sound.',

  // The Chain Bridge
  'The Hound used to sleep against the bakery door when the stones were warm. His iron collar left a dent in the wood.',
  'The Troll caught his first trout from this bridge. When the river caught fire, he put down his rod and started taking tolls.',
  'The Hangman once hung every swing in the village. As his rope slips over the rail, you recognize the knot he taught you.',
  'They told the Giant to hold the bridge until the last family crossed. Nobody told him the road out of the village was closed.',
  'The smith used to make horseshoes from the iron left at dusk. These days the palace counts even the filings on his floor.',
  'He keeps a spare key for every lock in the kingdom. You search the brass at his throat for one that fits a giant’s shackle.',

  // The Last Throne
  'The Herald’s first duty was to announce the birth of a prince. He still keeps the blue ribbon from that scroll in his pocket.',
  'They set the Knight beside a prince’s bed to keep the dark away. For years he watched a small hand draw houses by candlelight.',
  'The Queen taught her son to count the lights in the valley when he couldn’t sleep. These days he finishes before she sits down.',
  'The crows pay their rent in scraps of paper from the Collector’s desk. One flutters down at your feet, dusted with flour.',
  'He once led a hundred villagers to the palace to beg for fire. Somewhere on the stairs he began rehearsing his coronation.',
  'Beneath the throne, the stone is worn smooth where a little boy used to warm his feet. The King still tucks them there.',
]

export function bossStory(level) {
  return Number.isInteger(level) && level > 0 ? stories[level - 1] : undefined
}
