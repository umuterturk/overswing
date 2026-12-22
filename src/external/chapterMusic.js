// Bass roots in bar order from scripts/score/render.py. One pass is 60 seconds.
const roots = {
  ritual: [38, 38, 39, 38, 34, 31, 39, 33, 38, 39, 34, 36, 31, 39, 33, 38],
  furnace: [38, 38, 39, 33, 38, 34, 31, 33, 38, 39, 34, 33, 38, 34, 39, 33, 38, 36, 33, 38],
  iron: [
    38, 39, 38, 33, 38, 38, 39, 33, 38, 34, 36, 33, 38, 39, 34, 33, 38, 39, 38, 33, 38, 34, 39, 33,
    38, 34, 36, 39, 38, 39, 33, 38,
  ],
};

// Each four-bar response leaves room for the lead line. Values are beat,
// semitones above the current bass and velocity. Omitted beats are rests.
const parts = [
  [
    [0, 31, 0.19],
    [2, 24, 0.12],
    [7, 31, 0.14],
    [10, 24, 0.12],
    [12, 19, 0.16],
  ],
  [
    [0, 12, 0.3],
    [3, 19, 0.18],
    [5, 12, 0.19],
    [6, 12, 0.26],
    [8, 19, 0.24],
    [11, 12, 0.16],
    [14, 12, 0.26],
  ],
  [
    [0, 24, 0.22],
    [2, 31, 0.13],
    [6, 19, 0.17],
    [10, 24, 0.19],
    [11, 24, 0.11],
    [14, 31, 0.12],
  ],
  [
    [0, 12, 0.28],
    [2, 19, 0.16],
    [3, 24, 0.2],
    [6, 19, 0.23],
    [8, 12, 0.26],
    [9, 19, 0.14],
    [11, 24, 0.19],
    [13, 19, 0.2],
    [14, 12, 0.16],
  ],
  [
    [0, 24, 0.2],
    [2, 31, 0.14],
    [4, 24, 0.18],
    [6, 19, 0.14],
    [8, 24, 0.19],
    [10, 31, 0.14],
    [12, 36, 0.17],
    [14, 31, 0.11],
  ],
];
const balance = [
  [1, 0.78, 0.87],
  [0.97, 1, 0.91],
  [0.95, 0.77, 1.06],
  [0.96, 1, 0.87],
  [0.99, 0.89, 1.04],
];

export function chapterMix(values, chapter) {
  return values.map((level, i) => level * (balance[chapter]?.[i] ?? 1));
}

export function chapterNote(id, chapter, beat, scene, suspense) {
  const bar = Math.floor(beat / 4);
  const phrase = parts[chapter];
  if (!phrase || suspense >= 0.97) return null;
  const event = phrase.find(([at]) => at === beat % 16);
  if (!event) return null;
  const line = roots[id];
  const [, interval, velocity] = event;
  // Answer an octave lower on the repeat, thinning the fast boss arrangement.
  if (id === 'iron' && beat % 2 === 1) return null;
  const answer = Math.floor(bar / line.length) % 2 && interval >= 31 ? -12 : 0;
  const midi = line[bar % line.length] + interval + answer;
  const level = scene === 'market' ? 0.48 : scene === 3 ? 0.82 : 1;
  return {
    offset: chapter * 4,
    rate: 2 ** ((midi - 62) / 12),
    volume: velocity * level * (1 - 0.87 * suspense),
  };
}
