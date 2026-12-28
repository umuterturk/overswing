# Overswing score

The release includes the finished MP3 stems under public/score. There are no runtime music services or extra build dependencies. Home and Market play The Ritual (64 BPM), the two outer gates play The Butcher’s Furnace (80 BPM), and the boss plays Blood and Iron (128 BPM). The theme and percussion repeat at one minute. The color stem spans two minutes and introduces an answering phrase in its second half. All three start together at 24 kHz. The game retains one decoded set between gestures and briefly overlaps two during transitions.

The original arrangements use synthesized percussion, ambience, metal and guitar with sampled instruments from TimGM6mb through FluidSynth. To render again on Linux, install FFmpeg, libfluidsynth, TimGM6mb as the default GM soundfont, and the Python packages numpy, scipy and pyfluidsynth. Run these commands from the repository root.

```sh
for piece in 0 1 2; do python scripts/score/render.py "$piece"; done
python scripts/score/cues.py
```

Keep the cue timestamps in forgeScore.js synchronized with cues.py. The music volume controls the score and its phrases. The effects slider independently controls card, impact and coin sounds.

Run npm test, npm run build and npm run verify. For touch and playback checks, install Python Playwright with Chromium and WebKit, then run python scripts/score/mobile.py. CHROME_BIN optionally selects an installed Chromium. The checks use mobile browser profiles, simulated page lifecycle events and a Web Audio analyser. Real phone speaker response, Bluetooth routing and OS interruptions require device testing.

## Gameplay effects and rooms

Run `python scripts/score/foley.py` with NumPy, SciPy and FFmpeg to regenerate
`public/score/foley.mp3`, its timing index in `src/external/foleyIndex.js`, and
`public/score/rooms.mp3`. The original synthesized effects use a seeded render.
Each chapter has a 12-second mono bed with a one-second equal-power splice.
The five beds follow the story chapter order. The effects slider controls both
the beds and physical cues. The music slider controls the stems and responses.
The beds fade underneath significant actions. They play during gates and
illustrated story scenes, then fade away on the map.

The mobile playback check covers music-only, effects-only, fully muted and
combined playback. Set `AUDIO_BROWSERS=webkit` or `AUDIO_BROWSERS=chromium`
to exercise a single engine. It uses a disposable local origin and verifies
the audio graph and playback offsets. Listen on hardware to assess speaker
response and latency.

## Chapter music

Run `python scripts/score/chapters.py` with NumPy, SciPy and FFmpeg to
regenerate the mono D4 instrument bank. The five four-second regions are
wooden flute, iron mallet, submerged bell, plucked wire and clockwork celesta.
The sampler uses the existing score clock and music gain. It fades the
additional part during high risk and leaves the heartbeat clear. When the
harmony in render.py changes, update the bar roots in chapterMusic.js too.

The mobile check also verifies the chapter instrument offsets, timing, room
selection and live reduced-motion changes for all five chapter bosses.


## Story scenes

The story keeps The Ritual running between pages. Each cut in
`src/external/storySound.js` has a stem balance, a sequence of volume changes
and a matching window in `public/score/story.mp3`. The existing homecoming
figure returns at dawn on the clockwork celesta and village flute.

Run `python scripts/score/story.py` with NumPy, SciPy and FFmpeg to regenerate
the 34-second effects sprite. Keep its cut points and scene offsets in sync
with `storySound.js`. The music slider controls the arrangement, including the
dawn reprise. The effects slider controls ambience, impacts, bells and knocks.
