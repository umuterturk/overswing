"""Render a compact sample bank for the five chapter parts, all tuned to D4."""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

rate = 24000
t = np.arange(4 * rate) / rate
rng = np.random.default_rng(1606)
phase = 2 * np.pi * 293.66477 * t


def filtered_noise(lo, hi):
    band = butter(2, [lo, hi], 'bandpass', fs=rate, output='sos')
    return sosfilt(band, rng.normal(size=len(t)))


def modes(partials):
    # Modal resonances, each with its own damping time.
    return sum(gain * np.sin(phase * ratio) * np.exp(-t / decay)
               for ratio, gain, decay in partials)


# Hearth: a breathy wooden flute with a very slight delayed vibrato.
breath = filtered_noise(1100, 2600)
flute = (np.sin(phase + .07 * np.sin(30*t) * np.minimum(1, t*2))
         + .19*np.sin(phase*2.001) + .08*np.sin(phase*3) + .11*breath)
flute *= (1-np.exp(-18*t)) * np.exp(-1.55*t)

# Furnace: felted low mallet strike against a resonating iron body.
iron = modes([(1, 1, .36), (1.998, .58, .24), (3.91, .35, .12),
              (5.42, .22, .07), (8.04, .19, .045)])
iron += filtered_noise(660, 4500)*np.exp(-55*t)*.55

# Flooded cathedral: submerged bell with a beating doublet and a late return.
bell = modes([(1, .8, .93), (1.005, .48, .81), (2, .34, .72),
              (2.39, .22, .38), (3, .17, .54), (4.15, .15, .28)])
bell += .23*np.roll(bell, int(rate*.38))

# Bridge: a short plucked bass string with a metallic rattle.
wire = modes([(n+.0003*n*n, 1/n**.83, .51/n**.55) for n in range(1, 12)])
wire += .35*filtered_noise(2200, 6200)*np.exp(-29*t)

# Throne: two registers of a clockwork celesta.
keys = modes([(1, 1, .63), (2.001, .52, .47), (3.004, .12, .28),
              (4, .29, .36), (5.11, .09, .09), (6.87, .08, .06)])
keys += .11*np.sin(phase*.5)*np.exp(-4*t)

bank = []
for voice, space in zip([flute, iron, bell, wire, keys], [.29, .12, .43, .19, .32]):
    room = filtered_noise(230, 3600)*np.exp(-t/space)
    room[:660] = 0
    tail = fftconvolve(voice, room)[:len(t)]
    voice += tail*(space*voice.std()/tail.std())
    voice *= np.clip((t-.015)*260, 0, 1)*np.clip((3.94-t)*3, 0, 1)
    bank.append(.77*voice/np.max(np.abs(voice)))

dest = Path(__file__).resolve().parents[2]/'public/score/chapters.mp3'
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                '-ac', '1', '-i', 'pipe:0', '-b:a', '80k', str(dest)],
               input=np.concatenate(bank).astype('<f').tobytes(), check=True)
