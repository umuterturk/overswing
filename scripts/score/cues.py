"""Render the short orchestral responses in one mono sprite (seconds in forgeScore.js)."""

from pathlib import Path

import render as r
import subprocess
import numpy as np

r.B = 1


def phrase(start, notes, step, inst, v):
    for i, n in enumerate(notes):
        t = start + i * step
        r.note(t, inst, n, step * 1.27, v, 0, 0.3, 0.02, 0.28)
        r.note(t, 48, n - 12, step * 1.4, v * 0.7, 0, 0.4, 0.025, 0.25)


# A fragment of D–Eb–A–D, resolving differently for each decision.
r.bell(0, 74, 0.6)
phrase(0, [50, 57, 62], 0.18, 53, 0.52)
r.bell(2, 76, 0.83, 0, True)
phrase(2, [69, 74, 77], 0.21, 46, 0.63)
r.choir(4, [50, 57, 65], 1.27, 0.42)
phrase(4, [62, 63, 69, 74], 0.31, 46, 0.8)
r.boom(7, 0.62)
phrase(7, [62, 57, 51, 50], 0.29, 42, 0.62)
phrase(10, [57, 62, 65, 69], 0.25, 60, 0.53)
r.bell(10.7, 74, 0.49)
phrase(12, [62, 65, 69, 74], 0.29, 46, 0.83)
r.choir(12.4, [62, 69, 77], 0.95, 0.38)
r.boom(15, 0.81)
phrase(15, [50, 57, 62, 65, 64, 62], 0.37, 60, 0.58)
r.choir(16.5, [50, 57, 65], 1, 0.38)
r.boom(19, 0.95)
phrase(19, [50, 51, 45, 50, 57, 62, 65, 69, 74], 0.49, 60, 0.59)
r.choir(21.4, [50, 57, 65], 2.8, 0.43)
r.bell(23, 74, 0.64)
r.boom(26, 0.8)
phrase(26, [62, 57, 51, 50], 0.72, 42, 0.56)
r.choir(27.45, [38, 45, 51], 1.73, 0.43)
x = r.out.sum(axis=0).mean(axis=1)[: 30 * r.R]
t = r.tme(1.35)
ir = r.filt(r.noise(t), [150, 5400], "band") * np.exp(-5 * t)
x += r.sg.oaconvolve(x, ir / np.linalg.norm(ir))[: len(x)] * 0.42
subprocess.run(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        str(r.R),
        "-ac",
        "1",
        "-i",
        "pipe:0",
        "-ar",
        "24000",
        "-b:a",
        "64k",
        str(Path(__file__).resolve().parents[2] / "public/score/responses.mp3"),
    ],
    input=np.tanh(x).astype("<f").tobytes(),
    check=True,
)
