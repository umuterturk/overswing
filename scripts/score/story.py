"""Print Overswing's story Foley to one mono sprite. Times are seconds from each cut."""
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

RATE = 24000
rng = np.random.default_rng(3016)
tau = 2 * np.pi
reel = []


def begin(offset, duration):
    global zero, track
    zero = offset
    track = np.zeros(round(duration * RATE))


def air(t, low, high):
    filt = butter(2, [low, high], fs=RATE, btype='bandpass', output='sos')
    y = sosfilt(filt, rng.normal(size=len(t)))
    return y / np.std(y)


def layer(at, length, volume, signal, rise=.002, decay=6):
    i = round((at - zero) * RATE)
    assert i >= 0
    part = track[i:i+round(length*RATE)]
    t = np.arange(len(part)) / RATE
    part += (volume * signal(t) * (1-np.exp(-t/rise)) * np.exp(-decay*t/length)
             * np.minimum(1, (len(part)/RATE-t)/.02))


def gust(at, length, volume, band, rise=.002, decay=5):
    layer(at, length, volume, lambda t: air(t, *band), rise, decay)


def metal(at, hz, length, volume):
    # Split resonances. Low modes linger after the crown and rim have died out.
    modes = [(1, 1), (1.004, .37), (2.002, .68), (2.38, .43), (3.01, .4),
             (4.02, .25), (5.42, .12), (6.8, .086), (9.6, .05)]
    for ratio, strength in modes:
        layer(at, length, strength * volume, lambda t: np.sin(tau*hz*ratio*t),
              decay=4 + .23*ratio**2)


def impact(at, weight):
    gust(at, .13, .135*weight, (430, 3400))
    gust(at, 1.15, .18*weight, (60, 210), .022)
    layer(at, .67, .5*weight, lambda t: np.sin(tau*(62*t+1.4*(1-np.exp(-65*t)))))


def knock(at, hz, volume):
    gust(at, .048, .14*volume, (730, 5100))
    for ratio, amp in [(1, .52), (1.59, .23), (2.1, .24), (3.53, .052)]:
        layer(at, .23, amp*volume, lambda t: np.sin(tau*hz*ratio*t + .6*(1-np.exp(-130*t))))
    layer(at, .15, .26*volume, lambda t: np.sin(tau*105*t))


def flame(at, volume, length):
    gust(at-.19, length, volume, (82, 340), .22, 3.9)
    gust(at-.13, length*.7, .6*volume, (440, 1400), .11, 4)
    for dt in rng.uniform(0, length, round(28*length)):
        gust(at+dt, rng.uniform(.019, .085), volume*rng.uniform(.2, 1.1)*(1-dt/length),
             (1350, 6100), .0005)


def cut(space, peak):
    # A short pre-delay keeps transients distinct in the reflections.
    t = np.arange(round(RATE*space*5)) / RATE
    ir = air(t, 150, 3200)*np.exp(-t/space)
    ir[t < .041] = 0
    wet = fftconvolve(track, ir)[:len(track)]
    track[:] += wet * (.15 + .54*space) * track.std()/wet.std()
    track[:] *= np.clip((len(track)-np.arange(len(track)))/(.095*RATE)-.24, 0, 1)
    reel.append(track * (peak / np.max(np.abs(track))))


# 0–5. The pendulum steals the last light. A spark catches inside the pipe.
begin(2.7, 5)
gust(2.72, .8, .22, (240, 1100), .43, 1)
impact(3.2, 1)
metal(3.2, 109.6, 3.4, .19)
flame(6.2, .26, 1.4)
metal(6.2, 293.66, 1.4, .055)
cut(.47, .65)

# 5–8. Buried hot air hisses through an old valve.
begin(3, 3)
metal(3.42, 432, .35, .075)
metal(3.53, 547, .4, .058)
gust(3.57, .92, .09, (2100, 5900), .05)
flame(3.6, .42, 2.3)
cut(.19, .61)

# 8–11. Crackling parchment in front of the bellows.
begin(3, 3)
for i in range(9):
    gust(3.17+i*.042, .12, rng.uniform(.017, .07), (780, 4400), .02)
flame(3.6, .24, 2.2)
cut(.31, .53)

# 11–15. Copper carries the baker's call and a much smaller reply.
begin(2.8, 4)
for at, hz, volume in [(3.1, 214, 1), (3.5, 209, .85), (5.45, 276, .64), (5.85, 268, .58)]:
    knock(at, hz, volume)
    metal(at+.025, 146.83, .98, .064*volume)
cut(.6, .78)

# 15–20. Follow the chain uphill to the sudden catch.
begin(2.1, 5)
flame(2.5, .33, 3.2)
for i in range(17):
    at = 2.48 + 3.21*(1-(1-i/16)**1.27)
    metal(at, rng.uniform(310, 524), .43, .061)
    gust(at, .09, .069, (760, 3100))
impact(5.8, .82)
metal(5.8, 144, .37, .12)
cut(.19, .78)

# 20–27. The escapement opens. Bells answer at increasing distances.
begin(1, 7)
impact(1.4, .8)
for i in range(4):
    metal(1.4+i*.093, 320+64*i, .63, .068)
gust(1.61, 1.5, .2, (130, 590), .5, 2.4)
for at, hz, volume in [(3.8, 146.83, .29), (3.89, 219.8, .22), (4.24, 293.66, .126),
                       (4.61, 109.9, .11), (5.18, 440.1, .07)]:
    metal(at, hz, 4.3, volume)
cut(.72, .77)

# 27–34. Hearth, then the same two knocks, this time close enough to touch.
begin(.8, 7)
flame(1, .106, 4.97)
gust(1.22, 4.6, .092, (290, 1100), 1.25, 2.2)
knock(6, 246, .92)
knock(6.35, 239, .85)
cut(.14, .64)

out = Path(__file__).resolve().parents[2] / 'public/score/story.mp3'
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE),
                '-ac', '1', '-i', '-', '-b:a', '64k', str(out)],
               input=np.concatenate(reel).astype('<f4').tobytes(), check=True)
