import numpy as np, scipy.signal as sg, fluidsynth as fs, sys, functools
from numpy import sin, exp, pi

K = int(sys.argv[1]) if __name__ == "__main__" else 0
R = 44100
N = 60 * R
B = 60 / [80, 64, 128][K]
rng = np.random.default_rng(240 + K)
U = rng.uniform
# Three buses, printed in one pass to preserve humanization and sample phase.
N += R * 6
out = np.zeros((3, N, 2), dtype="f")
wet = out.copy()
s = fs.Synth(gain=1.0, samplerate=float(R))
s.setting("synth.reverb.active", 0)
s.setting("synth.chorus.active", 0)
sf = s.sfload("/usr/share/sounds/sf2/default-GM.sf2")


def filt(x, f, mode="low", order=2):
    return sg.sosfilt(sg.butter(order, f, mode, fs=R, output="sos"), x, axis=0)


def tme(d):
    return np.arange(round(R * d)) / R


def noise(t):
    return rng.standard_normal(len(t))


def hz(n):
    return 440 * 2 ** ((n - 69) / 12)


def norm(x):
    return x / max(0.00001, np.max(abs(x)))


def add(b, x, v, p=0, w=0.3, offset=0, idx=0):
    i = max(0, round(R * (b * B + offset)))
    x = x[: max(0, N - i)]
    if not len(x):
        return
    z = x[:, None] * v * np.sqrt([1 - p, 1 + p])
    out[idx, i : i + len(x)] += z
    wet[idx, i : i + len(x)] += z * w


@functools.lru_cache(None)
def samp(inst, n):
    s.all_sounds_off(0)
    s.get_samples(2000)
    s.program_select(0, sf, 128 if inst == 128 else 0, 0 if inst == 128 else inst)
    s.noteon(0, n, 104)
    x = s.get_samples(R * (2 if inst in (128, 45, 47, 46, 25, 115, 116) else 6))[
        ::2
    ].astype(float)
    s.noteoff(0, n)
    return norm(filt(x, 36, "high")).astype("f")


def note(b, j, n, d, v, p=0, w=0.35, a=0.03, rel=0.16):
    x = samp(j, n)
    l = min(len(x), int(R * (d * B + rel)))
    t = np.arange(l) / R
    env = np.minimum(1, t / a) * np.clip((t[-1] - t) / rel, 0, 1) ** 1.6
    if d > 1:
        env *= 0.78 + 0.22 * sin(pi * t / t[-1])
    idx = 0
    if j in (128, 47, 115):
        idx = 1
    elif (j in (52, 53, 40, 60, 58) and K != 1) or j in (73, 46):
        idx = 2
    add(b, x[:l] * env, v * U(0.91, 1.05), p, w, U(-0.012, 0.012), idx)


def drum(b, n, v, p=0, w=0.24):
    note(b, 128, n, 2, v, p, w, 0.0004)


def boom(b, v=1, f=53, p=0):
    t = tme(1.9)
    f *= U(0.97, 1.03)
    ph = 2 * pi * (f * t - 2 * t * t + 2.3 * (1 - exp(-39 * t)))
    x = (
        sin(ph) * exp(-4.9 * t)
        + 0.46 * sin(1.57 * ph) * exp(-6 * t)
        + 0.35 * sin(ph * 2.13) * exp(-10 * t)
        + filt(noise(t), 1300) * exp(-35 * t) * 1.6
    )
    add(b, np.tanh(x * 1.6) * np.minimum(1, t * 600), v, p, 0.29, idx=1)
    note(b, 47, 38 + round(12 * np.log2(f / 53)), 1.6, 0.52 * v, p, 0.48, 0.001)


def bell(b, n, v, p=0, metal=False):
    t = tme(4.8)
    x = 0
    for i, r in enumerate(
        [0.5, 1, 1.194, 1.506, 2, 2.51, 3.04, 4.17, 5.43, 6.8]
        if not metal
        else [1, 1.47, 2.12, 2.83, 3.73, 4.52, 5.8, 7.14]
    ):
        x += (
            sin(2 * pi * hz(n) * r * U(0.998, 1.002) * t)
            * exp(-t * (0.82 + i * 0.3) * (2.7 if metal else 1))
            / (1 + i * 0.23)
        )
    x += filt(noise(t), 4900) * exp(-t * 52) * 1.5
    add(b, norm(x) * np.minimum(1, t * 800), v, p, 0.82, idx=int(metal))
    if metal:
        drum(b, 53, 0.22 * v, p, 0.48)


def swell(b, d, v, p=0):
    t = tme(d * B)
    x = filt(noise(t), [260, 3700], "band")
    add(b, x * (t / t[-1]) ** 2 * np.minimum(1, (t[-1] - t) * 50), v, p, 0.6, idx=1)


def bed():
    for p in [-0.75, 0.75]:
        t = tme(60)
        x = noise(t)
        add(
            0,
            filt(x, [90, 540], "band")
            * (1 + 0.36 * sin(t * 1.66 + p * 3) + 0.2 * sin(3.4 * t)),
            0.24,
            p,
            0.35,
        )
        for _ in range(150):
            t = tme(0.05)
            add(
                U(0, 60 / B),
                filt(noise(t), 4600) * exp(-t * U(80, 300)),
                U(0.01, 0.065),
                p,
                0.35,
            )


def low(b, r, d, v):
    t = tme(d * B + 0.36)
    x = sum(
        sin(2 * pi * hz(r - 12) * i * t + 0.13 * sin(4 * t)) / (i**1.4)
        for i in range(1, 6)
    )
    add(b, x * np.minimum(1, 14 * t) * np.clip((t[-1] - t) / 0.4, 0, 1), v, 0, 0.12)


def choir(b, ns, d, v):
    for i, n in enumerate(ns):
        p = [-0.44, 0.48, 0.13, -0.21][i]
        note(b, 52, n, d, v, p, 0.8, 0.31, 0.54)
        note(b + 0.035, 53, n, d, v * 0.49, -p, 0.75, 0.42, 0.36)


def strings(b, ns, d, v):
    for i, n in enumerate(ns):
        note(b, 48, n, d, v, [-0.32, 0.45, -0.55, 0.26][i], 0.45, 0.14, 0.32)


def line(b, seq, j, v, p=-0.15, w=0.45):
    for off, n, d in seq:
        note(b + off, j, n, d, v, p, w, 0.042, 0.18)


def guitar(b, n, d, v, mute=False):
    for p in [-0.83, 0.83]:
        t = tme(d * B + 0.06)
        freq = hz(n - 12) * U(0.994, 1.006)
        x = 0
        for r in (1, 1.498, 2.001):
            phase = 2 * pi * r * freq * (t + 0.0011 * (1 - exp(-47 * t))) + U(-0.2, 0.2)
            for h in range(1, 15):
                x += (
                    sin(h * phase)
                    * sin(h * 0.65)
                    / (h**0.85)
                    * exp(-t * h * (1.9 if mute else 0.34))
                )
        x += 0.09 * noise(t) * exp(-83 * t)
        x = np.tanh(5 * filt(x, 104, "high") * exp(-t * (9 if mute else 1.3)))
        x = filt(x, [83, 3600], "band", 4)
        x = x + 0.86 * filt(x, [950, 2160], "band") + 0.7 * filt(x, [145, 280], "band")
        add(
            b,
            x * np.minimum(1, t * 900) * np.clip((t[-1] - t) / 0.071, 0, 1),
            v,
            p,
            0.11,
            U(0, 0.014),
        )
        note(b, 30, n, d, v * 0.68, p, 0.13, 0.002, 0.062)


def answer(loop):
    # Retain the original performance for a minute before adding a countermelody.
    out.fill(0)
    wet.fill(0)
    if K == 0:
        for bar, root in [(1, 62), (5, 58), (9, 63), (13, 58), (16, 62), (17, 60)]:
            line(
                bar * 4,
                [(0, root + 7, 1.45), (1.5, root + 3, 0.45), (2, root, 1.6)],
                40,
                0.32,
                0.35,
            )
    elif K == 1:
        for bar, n in [(1, 62), (3, 62), (5, 67), (9, 63), (11, 64), (13, 63)]:
            line(
                bar * 4,
                [(0.5, n + 12, 1.2), (2, n + 7, 0.78), (3, n, 1)],
                46,
                0.45,
                -0.4,
            )
    else:
        for bar, n in [
            (4, 50),
            (6, 51),
            (12, 50),
            (14, 58),
            (16, 50),
            (18, 50),
            (24, 50),
            (26, 48),
            (28, 50),
        ]:
            line(
                bar * 4,
                [(0, n, 1.4), (1.5, n + 7, 0.45), (2, n + 12, 1.56)],
                60,
                0.46,
                0.25,
            )
    t = tme(2.2)
    ir = filt(noise(t), [120, 4800], "band") * exp(-3 * t)
    v = out[2].mean(axis=1)
    v += sg.oaconvolve(v, ir / np.linalg.norm(ir))[: len(v)] * 0.54
    alt = 0.77 * loop + 0.62 * v[: len(loop), None]
    return np.concatenate((loop, alt))


def finish():
    t = tme([3.3, 5.5, 2.45][K])
    for i in range(2):
        ir = (
            filt(noise(t), [110, 5700], "band")
            * exp(-6.6 * t / t[-1])
            * np.clip((t - 0.027) * 40, 0, 1)
        )
        ir /= np.linalg.norm(ir)
        for delay in [0.026, 0.044, 0.066, 0.1]:
            ir[int((delay + U(0, 0.01)) * R)] += 0.24
        for j in range(3):
            out[j, :, i] += sg.oaconvolve(
                wet[j, :, i] * 0.74 + wet[j, :, 1 - i] * 0.26, ir
            )[:N]
    import subprocess
    from pathlib import Path

    path = Path(__file__).resolve().parents[2] / "public" / "score"
    # Share the original saturator's gain across stems so summing recovers the mix.
    z = np.stack([filt(x, 30, "high") for x in out])
    mix = z.sum(0) * 0.59
    z *= 0.59 * np.tanh(mix) / np.where(mix == 0, 1, mix)
    for j, x in enumerate(z):
        loop = x[: 60 * R].copy()
        loop[: 6 * R] += x[60 * R :] * np.linspace(1, 0, 6 * R)[:, None]
        loop[:220] *= np.linspace(0, 1, 220)[:, None]
        loop[-220:] *= np.linspace(1, 0, 220)[:, None]
        if j == 2:
            loop = answer(loop)
        name = ["furnace", "ritual", "iron"][K] + "-" + ["theme", "drums", "color"][j]
        subprocess.run(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "f32le",
                "-ar",
                str(R),
                "-ac",
                "2",
                "-i",
                "pipe:0",
                "-ar",
                "24000",
                "-ac",
                "1" if j else "2",
                "-b:a",
                "56k" if j else "112k",
                str(path / (name + ".mp3")),
            ],
            input=loop.astype("<f").tobytes(),
            check=True,
        )


if __name__ == "__main__":
    bed()
    mot = [(0, 62, 1.25), (1.5, 63, 0.43), (2, 57, 0.85), (3, 62, 0.95)]
    ans = [
        (0, 65, 0.92),
        (1, 64, 0.45),
        (1.5, 62, 0.46),
        (2, 58, 1.35),
        (3.5, 60, 0.45),
    ]
    ch = {
        38: [38, 45, 53],
        39: [39, 46, 55],
        34: [34, 41, 50],
        36: [36, 43, 52],
        33: [33, 40, 49],
        31: [31, 38, 46],
        41: [41, 48, 57],
    }
    if K == 0:
        for i, r in enumerate(
            [
                38,
                38,
                39,
                33,
                38,
                34,
                31,
                33,
                38,
                39,
                34,
                33,
                38,
                34,
                39,
                33,
                38,
                36,
                33,
                38,
            ]
        ):
            b = i * 4
            full = 4 <= i <= 10 or i >= 12
            hot = 12 <= i < 19
            low(b, r, 3.8, 0.27)
            strings(b, ch[r], 3.6, 0.245 if full else 0.18)
            if i in (0, 4, 8, 12, 16, 19):
                bell(b, 62, 0.8, 0.33)
                drum(b, 49, 0.34)
            if i in (3, 7, 11, 15, 18):
                swell(b + 2, 2, 0.49)
            if i in (0, 2, 11):
                line(b, mot, 42, 0.53)
                bell(b + 1.5, 63, 0.36, -0.48)
            if i in (4, 6, 8, 10, 12, 14, 16, 17):
                seq = mot if i in (4, 8, 12, 16) else ans
                line(b, seq, 42, 0.57)
                if hot or i == 8:
                    line(b, [(o, n + 12, d) for o, n, d in seq], 48, 0.38, 0.36)
            if i in (5, 7, 9, 13, 15, 18):
                line(
                    b,
                    [(0, r + 24, 1.4), (1.5, r + 31, 0.46), (2, r + 24, 1.75)],
                    60,
                    0.36,
                    0.1,
                )
            if i != 11:
                boom(b, 0.94)
            if i in [1, 2, 3]:
                boom(b + 2.5, 0.45, 74, -0.26)
            if full and i < 19:
                for k in [0, 0.5, 1.5, 2, 2.5, 3.5]:
                    note(
                        b + k,
                        42,
                        r + (7 if k in (0.5, 2.5) else 0),
                        0.28,
                        0.41,
                        -0.32,
                        0.24,
                        0.008,
                        0.08,
                    )
                for k in ([0.75, 1.5, 2, 2.75, 3.5] if hot else [1.5, 2.5, 3.5]):
                    boom(
                        b + k,
                        0.55 if k in (1.5, 2) else 0.33,
                        68 if k % 1 else 56,
                        U(-0.35, 0.35),
                    )
                bell(b + 2, 69 if i % 2 else 74, 0.67, (-1) ** i * 0.45, True)
                if i % 4 == 3:
                    for k in [3, 3.25, 3.5, 3.75]:
                        drum(b + k, 45, 0.47)
            if hot or i == 19:
                choir(b, [r + 12, r + 19], 3.5, 0.21)
            if i == 19:
                note(b, 58, 38, 2, 0.5)
    if K == 1:
        for i, r in enumerate(
            [38, 38, 39, 38, 34, 31, 39, 33, 38, 39, 34, 36, 31, 39, 33, 38]
        ):
            b = 4 * i
            low(b, r, 3.84, 0.23)
            if i in [0, 3, 7, 8, 12, 15]:
                bell(b, 50 if i != 7 else 45, 0.86, -0.38)
            if i in [3, 7, 11, 14]:
                swell(b + 1, 3, 0.28, 0.37)
            if i != 7:
                choir(b, [r + 12, r + 19, ch[r][2] + 12], 3.7, 0.24 if i < 8 else 0.32)
            if i in [0, 4, 8, 12]:
                for k, n, d in [
                    (0, 62, 2.7),
                    (3, 63, 0.92),
                    (4, 57, 1.87),
                    (6, 62, 1.77),
                ]:
                    note(b + k, 52, n, d, 0.55, 0.14, 0.84, 0.19, 0.4)
                    bell(b + k, n + 12, 0.44, 0.52)
                    if i >= 8:
                        note(b + k, 53, n + 12, d, 0.36, -0.16, 0.87, 0.17, 0.39)
            if i in (2, 6, 10, 14):
                line(
                    b,
                    [
                        (0, 70, 1.75),
                        (2, 69, 0.75),
                        (3, 67, 0.75),
                        (4, 65, 1.5),
                        (5.5, 64, 0.48),
                        (6, 62, 1.8),
                    ],
                    73,
                    0.25,
                    0.31,
                    0.89,
                )
            if i in [0, 2, 15]:
                boom(b, 0.58, 48)
            if 3 <= i < 15 and i != 7:
                for k, v in [(0, 0.75), (0.45, 0.32), (2.5, 0.47)]:
                    boom(b + k, v, 50 if k == 0 else 74, 0.13)
                for k in [1, 1.75, 3, 3.5]:
                    note(b + k, 115, 57, 0.36, 0.28, -0.52, 0.71, 0.001)
                    drum(b + k, 70, 0.16, 0.44)
                if i >= 8:
                    strings(b, ch[r], 3.6, 0.18)
                    for k in [0, 1.5, 2, 3.5]:
                        note(
                            b + k,
                            46,
                            r + 24 + (7 if k % 1 else 0),
                            1,
                            0.32,
                            -0.28,
                            0.64,
                            0.002,
                        )
            if i == 7:
                bell(b + 2.5, 75, 0.49, 0.52)
                boom(b + 3.5, 0.32, 80)
    if K == 2:
        for i, r in enumerate(
            [
                38,
                39,
                38,
                33,
                38,
                38,
                39,
                33,
                38,
                34,
                36,
                33,
                38,
                39,
                34,
                33,
                38,
                39,
                38,
                33,
                38,
                34,
                39,
                33,
                38,
                34,
                36,
                39,
                38,
                39,
                33,
                38,
            ]
        ):
            b = i * 4
            hook = 8 <= i < 16 or 20 <= i < 28
            gap = i in (3, 19, 30)
            end = i == 31
            low(b, r, 1 if gap else 3.74, 0.33)
            if i in (0, 4, 8, 12, 16, 20, 24, 28, 31):
                drum(b, 49, 0.49, 0.21)
                boom(b, 0.98)
                bell(b, 50, 0.62, 0.36)
            if i in (3, 7, 15, 19, 23, 27, 30):
                swell(b + 2, 2, 0.57)
            if hook or end:
                strings(b, ch[r], 3.65, 0.32)
                choir(b, [r + 12, r + 19], 3.72, 0.33)
                if not end:
                    seq = [
                        mot,
                        ans,
                        [(0, 69, 1.5), (1.5, 70, 0.44), (2, 67, 0.88), (3, 65, 0.95)],
                        [(0, 64, 1.5), (1.5, 62, 0.45), (2, 61, 1.52)],
                    ][i % 4]
                    line(b, seq, 48, 0.50)
                    line(b, [(k, n + 12, d) for k, n, d in seq], 40, 0.33, 0.29)
            if i in (0, 2, 16, 18, 28):
                line(b, mot, 60, 0.56)
            if gap or end:
                pat = [(0, r, 2.5 if end else 0.84)]
            elif hook:
                pat = [
                    (0, r, 1.22),
                    (1.5, r, 0.26),
                    (2, r, 0.36),
                    (2.5, r, 0.42),
                    (3, r + 7, 0.8),
                ]
            elif i % 2 == 0:
                pat = [
                    (0, 38, 0.62),
                    (0.75, 38, 0.21),
                    (1, 38, 0.28),
                    (1.5, 39, 0.4),
                    (2, 33, 0.61),
                    (2.75, 38, 0.22),
                    (3, 38, 0.7),
                ]
            else:
                pat = [
                    (0, r, 0.33),
                    (0.5, r, 0.27),
                    (1.25, r, 0.23),
                    (1.5, r, 0.3),
                    (2, r + 7, 0.67),
                    (3, r, 0.24),
                    (3.5, r, 0.24),
                ]
            for k, n, d in pat:
                guitar(b + k, n, d, 0.56, d < 0.5)
                drum(b + k, 36, 0.91)
                note(b + k, 34, n - 12, d, 0.54, 0, 0.06, 0.001, 0.05)
            if not end:
                for k in ([2] if i < 8 or 16 <= i < 20 or i >= 28 else [1, 3]):
                    if not gap:
                        drum(b + k, 38, 0.98, -0.07, 0.42)
                        drum(b + k, 40, 0.38, 0.14)
                if not gap:
                    for k in range(8):
                        drum(
                            b + k * 0.5,
                            46 if k % 4 == 0 else 42,
                            0.22 if k % 2 else 0.3,
                            0.42,
                        )
                if i in [3, 7, 15, 19, 27, 30]:
                    for q in range(4):
                        drum(b + 3 + q / 4, 48 - q * 2, 0.58, 0.42 - q * 0.24)
    finish()
