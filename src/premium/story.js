export const PROLOGUE = {
  heading: 'The last ember',
  scene: 'Linn holds out the last crust of bread. The bakery fire fades to one ember as snow falls beyond the door.',
  paragraphs: [
    '“Bring back enough fire for breakfast.”',
    'Those were your sister Linn’s last words before the village went cold.',
  ],
  action: 'FOLLOW THE FIRE',
};

// Each line appears with the winnings, so advancing directly to the next rival
// still tells the whole story. The illustrated scenes can be replayed on the map.
export const CHAPTERS = [
  {
    numeral: 'I', title: 'The Cold Hearth',
    scene: 'A snowbound village with one fire left.',
    beats: [
      'You find one live coal in the Butcher’s apron. It came from home.',
      'Two loaves still sit on the bakery shelf, waiting for the dough to rise.',
      'The goat’s bell bears the stamp of your village bakery.',
      'You hear a distant thud. The coal flares in time with it.',
      'The toll ledger lists every hearth in town. All marked PAID.',
      'Beneath the bones, a copper pipe runs warm under the snow.',
    ],
    heading: 'Two loaves',
    paragraphs: [
      'You feel the crust in your pocket. Linn slipped you the heel of yesterday’s loaf as you left.',
      'With every swing of the pendulum, heat races up the pipe. Away from home.',
    ],
    action: 'FOLLOW THE PIPE',
  },
  {
    numeral: 'II', title: 'The Furnace',
    scene: 'A stone fortress surrounds a blazing furnace.',
    beats: [
      'The Warden’s chain moves a piston. It pumps heat up the hill.',
      'The Dealer offers a warm bed. The price is your sister’s name.',
      'A drawer slides open. Inside, the names of a thousand villages.',
      'Behind bars, sparks beat against the iron like moths.',
      'The blade falls. You catch the sparks in your coat.',
      'The crown splits open. A single bell rings far below.',
    ],
    heading: 'The first thief',
    paragraphs: [
      'Inside the broken crown, a child has drawn a pipe from a cottage to his bed in the palace.',
      'On the back, in an old man’s hand, “One more house. Then I’ll be warm.”',
    ],
    action: 'DESCEND TO THE BELLS',
  },
  {
    numeral: 'III', title: 'The Sunken Bells',
    scene: 'Gold bells hang in a flooded blue cathedral.',
    beats: [
      'Under the water, hundreds of bells hang mouth down.',
      'You swim beneath one. The air inside smells of flour.',
      'The Ringer lifts his hammer. The bell answers in Linn’s voice.',
      'A thousand voices ask the same question. “Is anyone there?”',
      'The widow presses your palm to the bronze. “Knock back.”',
      'You strike the bell twice. Two small knocks come back.',
    ],
    heading: 'A knock from home',
    paragraphs: [
      'Two knocks. The signal Linn invented to wake you for the morning bake. You hear it again in the pipe.',
      'You tap a message into the bronze. “When the bells ring, open every oven door.”',
    ],
    action: 'CROSS THE BRIDGE',
  },
  {
    numeral: 'IV', title: 'The Chain Bridge',
    scene: 'Iron chains stretch over a river of fire.',
    beats: [
      'The hound tracks the bread in your coat. You give it half.',
      'The troll points at the river below. It flows uphill.',
      'The rope swings out over the fire. You catch it on the return.',
      'A giant holds the bridge together. His wrists are raw.',
      'Every link bears the name of a village. You find yours.',
      'The last key turns. The giant lets go.',
    ],
    heading: 'The counterweight',
    paragraphs: [
      'The bridge falls. Its chain pulls the pendulum back. For a heartbeat the river of fire runs home.',
      'Then the King catches the weight. He holds it still. Even the bells fall silent.',
    ],
    action: 'ASCEND THE THRONE',
  },
  {
    numeral: 'V', title: 'The Last Throne',
    scene: 'A golden pendulum hangs above a black throne.',
    beats: [
      'The Herald reads the royal decree. “There is only enough for one.”',
      'The knight melts. A child’s wooden sword falls to the floor.',
      'The Queen draws back her veil. “He still sleeps in his coat.”',
      'The crows have lined the throne with a thousand stolen names.',
      'The Usurper offers you the crown. You reach past it.',
      'You open the King’s hand. The pendulum swings free.',
    ],
    heading: 'One last swing',
    paragraphs: [
      'The weight reaches the middle. Every bell rings. Far away, Linn throws open the bakery ovens.',
      'The King shivers. You put the last piece of bread into his hand.',
    ],
    action: 'SEND THE FIRE HOME',
  },
].map((chapter, index) => ({
  ...chapter, index, first: 6 * index + 1, last: 6 * (index + 1),
}));

export const DAWN = {
  index: 5, scene: 'Linn offers a steaming loaf with a grin. Morning sunlight fills the bakery and every chimney smokes.',
  heading: 'Breakfast',
  paragraphs: [
    'At dawn, two knocks wake you. Linn has flour in her hair. Smoke curls from every chimney in the valley.',
    '“How many loaves?” you ask.',
    'She grins. “I’ve been baking all night.”',
  ],
};

export function storyChapter(level) {
  return CHAPTERS.find(chapter => level >= chapter.first && level <= chapter.last);
}
export function victoryLine(level) {
  const chapter = storyChapter(level);
  return chapter?.beats[level - chapter.first] || '';
}

// Shared links and the campaign use exactly the same set of scenes.
export const STORY_LEVELS = [1, ...CHAPTERS.map(chapter => chapter.last)];
export function storyPreview(search) {
  const request = new URLSearchParams(search).get('story');
  return STORY_LEVELS.find(level => String(level) === request);
}
