// Keep The Ritual's transport across every cut, including journal replays.
// mix: theme, drums, color, danger. ride: [scene seconds, gain, fade seconds].
// clip: [sprite offset, duration, scene seconds] from scripts/score/story.py.
export const storySound = {
  'story:1': {
    mix: [.58, 0, .82, 0],
    ride: [[0, .8, .55], [3.16, .13, .16], [5.88, 1, 2.05]],
    clip: [0, 5, 2.7],
  },
  'story:6': {
    mix: [.69, .19, .75, 0],
    ride: [[0, .69, .52], [3.44, .99, 1.7]],
    clip: [5, 3, 3],
  },
  'story:12': {
    mix: [.56, .26, .55, 0],
    ride: [[0, .94, .68], [2.98, .47, .48], [4.07, .96, 2.28]],
    clip: [8, 3, 3],
  },
  'story:18': {
    mix: [.41, 0, .78, 0],
    ride: [[0, .86, .55], [2.67, .21, .44], [6, .96, 2]],
    clip: [11, 4, 2.8],
  },
  'story:24': {
    mix: [.72, .53, .82, 0],
    ride: [[0, .61, .67], [2.28, 1, 2.2], [5.8, 0, .08], [7.27, .58, 1.56]],
    clip: [15, 5, 2.1],
  },
  'story:30': {
    mix: [.58, 0, .94, 0],
    ride: [[0, .36, .49], [1.45, 1, 2], [3.74, .35, .55], [6.5, .85, 1.5]],
    clip: [20, 7, 1],
  },
  'story:dawn': {
    mix: [.35, 0, 1, 0],
    ride: [[0, .1, .62], [4.7, .88, 1.25], [5.96, .36, .21], [6.6, 1, 2.63]],
    clip: [27, 7, .8],
  },
};
