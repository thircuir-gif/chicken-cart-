#!/usr/bin/env python3
"""Synthesises every sound in the Godot game (all original, made from sine/saw/noise/plucked
strings) into godot/assets/audio/: effects as 16-bit mono .wav, the music loop as .ogg.

Run:  python3 tools/make_sounds.py        Needs: pip install numpy soundfile
"""
import pathlib

import numpy as np
import soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "godot" / "assets" / "audio"
SR = 22050
rng = np.random.default_rng(7)


# --- building blocks ---------------------------------------------------------------------

def t_axis(d, sr=SR):
    return np.arange(int(d * sr)) / sr


def osc(freq, d, kind="sine", sr=SR):
    """freq may be a number or an array (per-sample frequency)."""
    n = int(d * sr)
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,)) if np.ndim(freq) else np.full(n, float(freq))
    ph = np.cumsum(f) / sr
    if kind == "sine":
        return np.sin(2 * np.pi * ph)
    if kind == "saw":
        return 2.0 * (ph % 1.0) - 1.0
    if kind == "square":
        return np.sign(np.sin(2 * np.pi * ph))
    if kind == "tri":
        return 2.0 * np.abs(2.0 * (ph % 1.0) - 1.0) - 1.0
    raise ValueError(kind)


def noise(d, sr=SR):
    return rng.uniform(-1, 1, int(d * sr))


def lowpass(x, cutoff, sr=SR):
    """One-pole low-pass; cutoff may vary per sample."""
    c = np.broadcast_to(np.asarray(cutoff, dtype=float), x.shape)
    a = 1.0 - np.exp(-2 * np.pi * c / sr)
    y = np.empty_like(x)
    acc = 0.0
    for i in range(len(x)):
        acc += a[i] * (x[i] - acc)
        y[i] = acc
    return y


def highpass(x, cutoff, sr=SR):
    return x - lowpass(x, cutoff, sr)


def env(d, a=0.005, r=None, sr=SR, curve=3.0):
    n = int(d * sr)
    e = np.ones(n)
    na = max(1, int(a * sr))
    e[:na] = np.linspace(0, 1, na)
    tail = np.linspace(1, 0, n - na) ** curve if r is None else None
    if r is None:
        e[na:] = tail
    else:
        nr = min(n - na, int(r * sr))
        e[n - nr:] = np.linspace(1, 0, nr) ** curve
    return e


def pluck(freq, d, bright=0.5, sr=SR):
    """Karplus-Strong plucked string."""
    n = int(d * sr)
    p = max(2, int(sr / freq))
    buf = rng.uniform(-1, 1, p)
    buf = lowpass(buf, 1500 + 6000 * bright, sr)
    out = np.empty(n)
    for i in range(n):
        j = i % p
        out[i] = buf[j]
        buf[j] = 0.5 * (buf[j] + buf[(j + 1) % p]) * 0.996
    return out


def mix(*parts):
    n = max(len(p) for p in parts)
    y = np.zeros(n)
    for p in parts:
        y[:len(p)] += p
    return y


def at(x, start, total, sr=SR):
    y = np.zeros(int(total * sr))
    s = int(start * sr)
    e = min(len(y), s + len(x))
    y[s:e] += x[:e - s]
    return y


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1.0
    return x / m * peak


def save(name, x, loop=False, peak=0.9):
    x = norm(x, peak)
    if loop:  # tiny crossfade at the seam
        n = min(len(x) // 20, 600)
        fade = np.linspace(0, 1, n)
        x[:n] = x[:n] * fade + x[-n:] * (1 - fade)
        x = x[:-n]
    sf.write(OUT / f"{name}.wav", x.astype(np.float32), SR, subtype="PCM_16")


# --- karts ---------------------------------------------------------------------------------

def engine():
    # a small two-stroke putter: pulse train through a low-pass, one exact second so it loops
    d = 1.0
    t = t_axis(d)
    base = 55.0
    pulses = (np.sin(2 * np.pi * base * t) > 0.6).astype(float)
    body = lowpass(pulses + 0.4 * osc(base * 2, d, "saw"), 900)
    rumble = 0.3 * lowpass(noise(d), 300)
    return body + rumble


def drift():
    d = 1.0  # loops: tyre squeal
    t = t_axis(d)
    f = 1900 + 120 * np.sin(2 * np.pi * 7 * t)
    return 0.6 * osc(f, d, "tri") * (0.7 + 0.3 * np.sin(2 * np.pi * 13 * t)) + 0.5 * highpass(noise(d), 2500)


def drift_spark():
    d = 0.18
    return (osc(np.linspace(1400, 2600, int(d * SR)), d, "square") * 0.4 + highpass(noise(d), 4000)) * env(d)


def boost():
    d = 0.9
    whoosh = lowpass(noise(d), np.linspace(400, 5000, int(d * SR))) * env(d, 0.05, curve=1.5)
    rise = osc(np.linspace(180, 720, int(d * SR)), d, "saw") * 0.35 * env(d, 0.02)
    return whoosh + rise


def bump():
    d = 0.3
    return lowpass(noise(d), 250) * env(d, 0.002) + osc(70, d) * env(d, 0.002, curve=5) * 0.8


# --- items ---------------------------------------------------------------------------------

def blip(f0, f1, d, kind="square", vol=0.6):
    return osc(np.linspace(f0, f1, int(d * SR)), d, kind) * env(d, 0.003, curve=1.5) * vol


def item_roll():
    d = 1.0
    y = np.zeros(int(d * SR))
    tt = 0.0
    k = 0
    while tt < d - 0.05:
        f = [523, 659, 784, 880][k % 4]
        y += at(blip(f, f, 0.04, "square", 0.4), tt, d)
        tt += 0.05 + 0.1 * tt
        k += 1
    return y


def item_get():
    return mix(at(blip(784, 784, 0.09, "tri"), 0, 0.3), at(blip(1175, 1175, 0.18, "tri"), 0.08, 0.3))


def kernel():
    return blip(1568, 2093, 0.12, "sine", 0.8)


def use_pepper():
    d = 0.8
    return boost()[: int(d * SR)] * env(d, 0.01, curve=1.2) + blip(300, 900, d, "saw", 0.3)


def use_egg():
    d = 0.35
    return osc(np.linspace(600, 250, int(d * SR)), d, "sine") * env(d) + 0.3 * lowpass(noise(d), 1200) * env(d, curve=6)


def use_corn():
    d = 0.6
    return lowpass(noise(d), 2500) * env(d, 0.02, curve=1.2) * 0.7 + blip(200, 500, d, "saw", 0.4)


def use_bees():
    d = 1.2
    t = t_axis(d)
    f = 220 + 25 * np.sin(2 * np.pi * 9 * t) + 10 * np.sin(2 * np.pi * 23 * t)
    return lowpass(osc(f, d, "saw"), 1800) * env(d, 0.08, r=0.3, curve=1)


def use_muck():
    d = 0.5
    return lowpass(noise(d), np.linspace(900, 150, int(d * SR))) * env(d, 0.01, curve=2) + osc(90, d) * env(d, curve=4) * 0.5


def use_shield():
    d = 0.7
    return mix(*(at(blip(f, f, 0.5, "sine", 0.5), i * 0.07, d) for i, f in enumerate([523, 659, 784, 1047])))


def use_fox():
    # a sly yip and a scamper
    d = 0.9
    yip = osc(np.concatenate([np.linspace(700, 1300, 2000), np.linspace(1300, 800, 3000)]), 5000 / SR, "saw")
    yip = lowpass(yip, 2500) * env(5000 / SR, 0.01, curve=1.5)
    steps = mix(*(at(lowpass(noise(0.04), 1500) * env(0.04), 0.3 + i * 0.08, d) for i in range(7)))
    return mix(yip, steps * 0.6)


def use_worm():
    d = 1.4
    notes = [523, 659, 784, 1047, 784, 1047, 1319]
    return mix(*(at(blip(f, f, 0.22, "tri", 0.6), i * 0.17, d) for i, f in enumerate(notes)))


def hit_spin():
    d = 0.8
    wob = osc(np.linspace(900, 200, int(d * SR)) * (1 + 0.15 * np.sin(2 * np.pi * 12 * t_axis(d))), d, "tri")
    return mix(wob * env(d, 0.005, curve=1.2) * 0.7, bump())


def hit_flip():
    d = 1.0
    up = osc(np.linspace(200, 1200, int(d * SR)), d, "square") * 0.3 * env(d, 0.01, curve=1)
    return mix(bump(), up)


def shield_block():
    d = 0.4
    return mix(osc(1760, d) * env(d), osc(2637, d) * env(d) * 0.5, highpass(noise(0.05), 3000) * 0.4)


# --- world ---------------------------------------------------------------------------------

def splash():
    d = 0.8
    body = lowpass(noise(d), np.linspace(3500, 500, int(d * SR))) * env(d, 0.005, curve=2)
    drops = mix(*(at(blip(f, f * 1.6, 0.04, "sine", 0.4), 0.15 + i * 0.07, d)
                  for i, f in enumerate(rng.uniform(800, 1600, 8))))
    return body + drops


def crash():
    d = 0.7
    cracks = mix(*(at(lowpass(noise(0.05), 3000) * env(0.05), rng.uniform(0, 0.25), d) for _ in range(9)))
    return mix(cracks, bump() * 0.8)


def splat():
    d = 0.4
    return lowpass(noise(d), np.linspace(1200, 200, int(d * SR))) * env(d, 0.003, curve=1.5) + osc(np.linspace(200, 80, int(d * SR)), d) * env(d) * 0.6


def thunk():
    d = 0.5
    return osc(np.linspace(110, 60, int(d * SR)), d) * env(d, 0.002, curve=2) + lowpass(noise(d), 400) * env(d, curve=4) * 0.6


def boost_pad():
    return blip(400, 1600, 0.25, "saw", 0.5) + lowpass(noise(0.25), 3000) * env(0.25) * 0.3


def honk():
    d = 0.9
    t = t_axis(d)
    two = osc(330, d, "saw") + osc(415, d, "saw")
    gate = ((t < 0.3) | ((t > 0.42) & (t < 0.85))).astype(float)
    return lowpass(two, 1400) * lowpass(gate, 60)


def oink():
    d = 0.45
    t = t_axis(d)
    f = 190 + 60 * np.sin(np.pi * t / d)
    grunt = lowpass(osc(f, d, "saw") * (1 + 0.8 * np.sin(2 * np.pi * 34 * t)), 900)
    return grunt * env(d, 0.03, r=0.15, curve=1) + lowpass(noise(d), 600) * 0.3 * env(d, curve=2)


def moo():
    d = 1.4
    t = t_axis(d)
    f = 120 + 25 * np.sin(np.pi * t / d) - 10 * t
    body = osc(f, d, "saw")
    cutoff = 300 + 900 * np.sin(np.pi * np.clip(t / 0.9, 0, 1))
    return lowpass(body, cutoff) * env(d, 0.15, r=0.4, curve=1)


def bark():
    d = 0.5
    one = lowpass(osc(np.linspace(600, 380, 3000), 3000 / SR, "saw") + 0.5 * noise(3000 / SR), 1800) * env(3000 / SR, 0.004, curve=2)
    return mix(at(one, 0.0, d), at(one * 0.85, 0.22, d))


def caw():
    d = 0.5
    t = t_axis(d)
    f = 520 + 120 * np.sin(np.pi * t / d)
    harsh = osc(f, d, "saw") * (1 + 0.6 * np.sin(2 * np.pi * 47 * t)) + 0.5 * noise(d)
    return lowpass(harsh, 2200) * env(d, 0.02, r=0.2, curve=1)


def cluck(f0, speed, rough):
    """Three quick clucks; each chicken has its own pitch, pace and rasp."""
    d = 0.75
    one_d = 0.09 / speed
    out = np.zeros(int(d * SR))
    for i, (lift, gap) in enumerate([(1.0, 0.0), (1.15, 0.16), (0.95, 0.34)]):
        n = int(one_d * SR)
        f = np.linspace(f0 * lift * 1.4, f0 * lift, n)
        c = osc(f, one_d, "saw") * (1 - rough) + noise(one_d) * rough
        c = lowpass(c, 2600) * env(one_d, 0.004, curve=1.5)
        out += at(c, gap / speed, d)
    return out


def rain():
    d = 2.0  # loops
    hiss = lowpass(highpass(noise(d), 800), 6000) * 0.6
    drops = mix(*(at(blip(f, f * 0.7, 0.02, "sine", 0.25), s, d)
                  for f, s in zip(rng.uniform(1500, 4000, 90), rng.uniform(0, d - 0.03, 90))))
    return hiss + drops


def beep():
    return blip(660, 660, 0.25, "square", 0.6)


def beep_go():
    return blip(1320, 1320, 0.6, "square", 0.6)


def fanfare():
    notes = [(392, 0.0, 0.15), (523, 0.15, 0.15), (659, 0.3, 0.15), (784, 0.45, 0.45), (659, 0.95, 0.15), (784, 1.1, 0.8)]
    d = 2.0
    parts = []
    for f, s, l in notes:
        parts.append(at((osc(f, l, "saw") * 0.5 + osc(f * 2, l, "square") * 0.15) * env(l, 0.01, r=0.1, curve=1), s, d))
        parts.append(at(pluck(f / 2, l + 0.3) * 0.5, s, d))
    return lowpass(mix(*parts), 3500)


def ui_click():
    return blip(900, 1200, 0.05, "tri", 0.7)


# --- music ---------------------------------------------------------------------------------

MSR = 32000


def music():
    """An original country hoe-down in G: banjo rolls, plucked bass, fiddle tune, brushes.
    32 bars at 120 bpm = 64 s, loops cleanly."""
    bpm = 120.0
    beat = 60.0 / bpm
    bars = 32
    total = bars * 4 * beat
    n = int(total * MSR)
    y = np.zeros(n + MSR)
    G, C, D, Em = [196.0, 246.94, 293.66], [261.63, 329.63, 392.0], [293.66, 369.99, 440.0], [164.81, 196.0, 246.94]
    prog = [G, G, C, G, G, Em, D, D, G, G, C, C, Em, D, G, G]
    roots = {id(G): 98.0, id(C): 130.81, id(D): 146.83, id(Em): 82.41}

    def put(sig, start):
        s = int(start * MSR)
        e = min(len(y), s + len(sig))
        y[s:e] += sig[: e - s]

    # pre-render a few plucked notes per pitch and reuse them (Karplus-Strong is slow)
    cache = {}

    def pl(f, d, bright):
        key = (round(f, 2), round(d, 3), bright)
        if key not in cache:
            cache[key] = pluck(f, d, bright, MSR)
        return cache[key]

    scale = [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25]
    tune_rng = np.random.default_rng(11)
    # two 8-bar phrases for the fiddle, A then B, each played twice
    phrases = []
    for ph in range(2):
        notes = []
        for bar in range(8):
            ch = prog[(ph * 8 + bar) % 16]
            pos = 0.0
            while pos < 4.0:
                dur = tune_rng.choice([0.5, 0.5, 1.0, 1.0, 1.5]) if pos < 3.0 else 4.0 - pos
                dur = min(dur, 4.0 - pos)
                if pos == 0.0:
                    f = ch[tune_rng.integers(0, 3)] * 2
                else:
                    f = scale[tune_rng.integers(3, 10)]
                if tune_rng.random() < 0.15 and pos > 0:
                    f = 0.0  # rest
                notes.append((bar * 4 + pos, dur, f))
                pos += dur
        phrases.append(notes)
    order = [0, 0, 1, 1]
    for rep, ph in enumerate(order):
        base_bar = rep * 8
        for b4, dur, f in phrases[ph]:
            if f <= 0:
                continue
            start = (base_bar * 4 + b4) * beat
            d = dur * beat
            t = t_axis(d, MSR)
            vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.2, 0, 1)
            tone = osc(f * vib, d, "saw", MSR)
            tone = lowpass(tone, 2600, MSR) * env(d, 0.04, r=min(0.12, d * 0.5), sr=MSR, curve=1) * 0.22
            if rep >= 2 or ph == 1:
                put(tone, start)
            elif rep == 1:
                put(tone * 0.9, start)
    for bar in range(bars):
        ch = prog[bar % 16]
        t0 = bar * 4 * beat
        root = roots[id(ch)]
        # bass: root on 1, fifth on 3 (boom-chick)
        put(pl(root, 0.45, 0.2) * 0.55, t0)
        put(pl(root * 1.5, 0.45, 0.2) * 0.5, t0 + 2 * beat)
        # banjo roll: eighth notes over the chord
        roll = [ch[0] * 2, ch[1] * 2, ch[2] * 2, ch[1] * 4, ch[0] * 2, ch[2] * 2, ch[1] * 2, ch[2] * 4]
        if bar >= 4:
            for i, f in enumerate(roll):
                put(pl(f, 0.35, 0.8) * 0.16, t0 + i * beat * 0.5)
        # chick: a short strummed chord on 2 and 4
        for b in (1, 3):
            strum = sum(pl(f, 0.2, 0.6) for f in ch) * 0.07
            put(strum, t0 + b * beat)
        # brushes / shaker and a soft kick
        for i in range(8):
            s = highpass(rng.uniform(-1, 1, int(0.05 * MSR)), 4000, MSR) * env(0.05, 0.002, sr=MSR, curve=2)
            put(s * (0.09 if i % 2 else 0.05), t0 + i * beat * 0.5)
        for b in (0, 2):
            k = osc(np.linspace(110, 45, int(0.18 * MSR)), 0.18, "sine", MSR) * env(0.18, 0.002, sr=MSR, curve=2)
            put(k * 0.35, t0 + b * beat)
    # wrap the tail round to the start so the loop has no gap
    tail = y[n:]
    y = y[:n]
    y[: len(tail)] += tail
    return norm(y, 0.8)


SOUNDS = {
    "engine": (engine, True), "drift": (drift, True), "drift_spark": (drift_spark, False),
    "boost": (boost, False), "bump": (bump, False),
    "item_roll": (item_roll, False), "item_get": (item_get, False), "kernel": (kernel, False),
    "use_pepper": (use_pepper, False), "use_egg": (use_egg, False), "use_corn": (use_corn, False),
    "use_bees": (use_bees, False), "use_muck": (use_muck, False), "use_shield": (use_shield, False),
    "use_fox": (use_fox, False), "use_worm": (use_worm, False),
    "hit_spin": (hit_spin, False), "hit_flip": (hit_flip, False), "shield_block": (shield_block, False),
    "splash": (splash, False), "crash": (crash, False), "splat": (splat, False), "thunk": (thunk, False),
    "boost_pad": (boost_pad, False), "honk": (honk, False), "oink": (oink, False), "moo": (moo, False),
    "bark": (bark, False), "caw": (caw, False), "rain": (rain, True),
    "beep": (beep, False), "beep_go": (beep_go, False), "fanfare": (fanfare, False), "ui_click": (ui_click, False),
}
CLUCKS = {  # pitch, pace, rasp per chicken
    "henrietta": (620, 1.2, 0.15), "rooster": (380, 0.9, 0.3), "fluffy": (760, 1.0, 0.05),
    "speckles": (560, 1.05, 0.2), "fred": (480, 1.3, 0.4), "duchess": (700, 0.85, 0.1),
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (fn, loop) in SOUNDS.items():
        save(name, np.asarray(fn(), dtype=float), loop)
    for ch, (f, sp, ro) in CLUCKS.items():
        save("cluck_" + ch, cluck(f, sp, ro))
    m = music()
    sf.write(OUT / "music_barnyard.ogg", m.astype(np.float32), MSR, format="OGG", subtype="VORBIS")
    total = sum(p.stat().st_size for p in OUT.iterdir() if p.suffix in (".wav", ".ogg"))
    print(f"{len(SOUNDS) + len(CLUCKS) + 1} sounds, {total // 1024} KB in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
