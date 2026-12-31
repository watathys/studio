# A film's sound, ready to use: the timing of the words, effects for what people do, the sound of each place, two ways to play
# music, and the mix. film_audio.py says what happens when:
#   T = track([(0, "home"), (12, "street")])     the places, by the number of the word they start on; their room tone is laid by itself
#   T.rustle(T.s(5), -36)                        T.s(i), T.e(i): word i starts, ends. Loudness in LUFS: -30 clear, -36 quiet, -42 barely there
#   T.picked(...) or T.groove(...)               the music: your own chords and melody
#   T.finish(music=-11)                          mixes to audio/mix.wav, music and effects under the voice
import os, sys, json
from types import SimpleNamespace
import numpy as np
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from dsp import SR, ns, dbg, rng, lp, hp, bp, colored, place, pan, st, norm_to, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st
import instruments as I
import sfx_gen as G

VOICE = os.path.join(HERE, "..", "voice", "voice.wav")
WORDS = os.path.join(HERE, "..", "src", "films", "film", "words.json")
F = I.m2f


def track(places, seed=1050):
    W = json.load(open(WORDS))
    DUR = round((W[-1]["e"] + 0.27) * 30) / 30; N = ns(DUR)
    R = rng(seed)
    def r(): return rng(int(R.integers(1 << 30)))
    def s(i): return W[i]["s"]
    def e(i): return W[i]["e"]

    # ---------------- effects: name(when, loudness, side -1..1) ----------------
    sfx = np.zeros((2, N))
    def ev(x, t, lufs, p=0.0, lpf=None, hpf=None):
        if t >= DUR: return
        x = np.asarray(x, float)
        if lpf: x = lp(x, lpf)
        if hpf: x = hp(x, hpf)
        x = pan(x, p) if x.ndim == 1 else x
        y = np.concatenate([x, np.zeros((2, ns(0.5)))], axis=1); y = norm_to(y, lufs, "momentary"); place(sfx, y, max(0.0, t))
    def env(n, pts): return np.interp(np.arange(n) / SR, [q[0] for q in pts], [q[1] for q in pts])
    def span(x, d, fade=0.08): return x * env(len(x), [(0, 0), (fade, 1), (d - fade, 1), (d, 0)])
    def noise(dur, lo, hi, tilt=0.0, pts=None):
        n = ns(dur); x = bp(colored(n, r(), tilt), lo, hi); return x * env(n, pts or [(0, 0), (0.01, 1), (dur * 0.5, 0.5), (dur, 0)])
    def mono(x): x = np.asarray(x, float); return x if x.ndim == 1 else x.mean(0)
    def roomtone(t0, t1, lufs, cut=300):
        d = t1 - t0
        if d > 0.05: ev(span(lp(colored(ns(d), r(), -2.0), cut), d), t0, lufs)
    def hum(t0, t1, lufs, f0=100.0):
        d = t1 - t0
        if d <= 0.05: return
        n = ns(d); tt = np.arange(n) / SR; x = sum(np.sin(2 * np.pi * f0 * k * tt) / k for k in (1, 2, 3, 5)) + 0.4 * hp(colored(n, r(), 0.0), 3000)
        ev(span(x, d), t0, lufs)
    def crickets(t0, t1, lufs):
        d = t1 - t0
        if d > 0.05: ev(span(mono(G.crickets(d, r(), 3)), d, 0.2), t0, lufs, -0.2)
    def breeze(t0, t1, lufs):
        d = t1 - t0
        if d > 0.05: ev(span(mono(G.breeze(d, r(), 1.0, 0.2, 700)), d, 0.2), t0, lufs)
    def traffic(t0, t1, lufs):
        d = t1 - t0
        if d <= 0.05: return
        n = ns(d); tt = np.arange(n) / SR
        x = lp(colored(n, r(), -1.2), 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.12 * tt + float(R.uniform(0, 6))) ** 2)
        ev(span(x, d, 0.2), t0, lufs, 0.3)
    def crowd(t0, t1, lufs, bases=(160, 220, 270, 330), lpf=2800, rate=4.4):
        d = t1 - t0
        if d <= 0.05: return
        for k, bb in enumerate(bases):
            x = st(mono(G.babble(d, r(), bb, 0.8 + 0.1 * k, rate=rate)))
            ev(x * env(x.shape[1], [(0, 0), (0.15, 1), (d - 0.15, 1), (d, 0)])[None, :], t0 + 0.04 * k, lufs, [-0.5, 0.4, -0.2, 0.5][k % 4], lpf=lpf)
    def wrench(t, lufs):  # an impact wrench in the back bay
        n = ns(0.6); tt = np.arange(n) / SR
        x = bp(colored(n, r(), 0.0), 600, 4000) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 38 * tt))) * env(n, [(0, 0), (0.02, 1), (0.5, 1), (0.6, 0)])
        ev(x, t, lufs, -0.5, lpf=2500)
    def creak(t, lufs): ev(mono(G.creak(0.6, r())), t, lufs, float(R.uniform(-0.6, 0.6)))
    def tick(t0, t1, lufs):
        t = t0
        while t < t1: ev(noise(0.02, 2500, 7000, 0.0, [(0, 0), (0.001, 1), (0.02, 0)]), t, lufs, 0.5); t += 1.0
    def steps(t0, t1, lufs, gap=0.44, p=0.2):
        t = t0
        while t < t1: ev(G.stroll_step(r(), 0.4), t, lufs + float(R.uniform(-3, 0)), p); t += gap
    def tap(t, lufs, p=0.0):  # a fingertip on glass
        n = ns(0.04); tt = np.arange(n) / SR; ev((bp(colored(n, r(), 0.0), 1500, 6000) + 0.6 * np.sin(2 * np.pi * 900 * tt)) * np.exp(-tt * 140), t, lufs, p)
    def typing(t0, t1, lufs, rate=9.0):
        t = t0
        while t < t1: tap(t, lufs + float(R.uniform(-4, 0)), float(R.uniform(-0.2, 0.2))); t += float(R.exponential(1.0 / rate)) + 0.04
    def buzz(t, lufs):  # a phone vibrating on a counter
        for k in range(2):
            n = ns(0.32); tt = np.arange(n) / SR
            x = (np.sign(np.sin(2 * np.pi * 172 * tt)) * 0.5 + bp(colored(n, r(), 0.0), 300, 2000)) * env(n, [(0, 0), (0.02, 1), (0.3, 1), (0.32, 0)])
            ev(lp(x, 2200), t + 0.45 * k, lufs, 0.2)
    def ping(t, lufs, m=88, p=0.2): ev(I.vibes(F(m), 0.4, r(), dur=0.5), t, lufs, p)
    def beep(t, lufs):  # the card reader approves
        n = ns(0.16); tt = np.arange(n) / SR; ev(np.sin(2 * np.pi * 2093 * tt) * env(n, [(0, 0), (0.005, 1), (0.14, 1), (0.16, 0)]), t, lufs, 0.2)
    def ring(t, lufs, reps=2):  # a phone ringing
        for k in range(reps):
            n = ns(0.5); tt = np.arange(n) / SR
            x = (np.sin(2 * np.pi * 1300 * tt) + np.sin(2 * np.pi * 1650 * tt)) * (np.sin(2 * np.pi * 20 * tt) > 0) * env(n, [(0, 0), (0.01, 1), (0.48, 1), (0.5, 0)])
            ev(x, t + 0.75 * k, lufs, 0.3)
    def sparkle(t, lufs, p=0.2, base=(74, 81)):
        for k, m in enumerate(base): ev(I.vibes(F(m), 0.35, r(), dur=0.9), t + 0.07 * k, lufs - 4 - 2 * k, p)
    def stars5(t, lufs):
        for k, m in enumerate((81, 83, 86, 88, 93)): ev(I.glock(F(m), 0.4, r(), 0.8), t + 0.07 * k, lufs, -0.2 + 0.1 * k)
    def chiching(t, lufs):  # a cash register: a bell and coins
        ev(I.glock(F(96), 0.6, r(), 1.4), t, lufs, 0.1); ev(I.glock(F(100), 0.5, r(), 1.2), t + 0.09, lufs - 2, 0.1)
        for k in range(5): ev(G.clink(r(), float(R.uniform(2400, 4200)), 0.06, 0.8), t + 0.03 + 0.045 * k, lufs - 6, float(R.uniform(-0.4, 0.4)))
    def toaster(t, lufs):  # the spring, then a small ding
        n = ns(0.25); tt = np.arange(n) / SR
        ev(np.sin(2 * np.pi * np.cumsum(400 + 900 * np.exp(-tt * 20)) / SR) * np.exp(-tt * 14), t, lufs, 0.3)
        ev(I.glock(F(84), 0.5, r(), 0.8), t + 0.05, lufs - 3, 0.3)
    def marker(t, d, lufs, p=0.3):
        n = ns(d); tt = np.arange(n) / SR; x = bp(colored(n, r(), 0.3), 900, 5000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 7 * tt)))
        ev(x * env(n, [(0, 0), (0.02, 1), (d - 0.03, 0.9), (d, 0)]), t, lufs, p)
    def stamp(t, lufs): ev(mono(G.push_thump(r())), t, lufs, 0.0); ev(noise(0.08, 200, 1200), t, lufs - 4)
    def whoosh(t, lufs=-31): ev(G.whoosh(0.42, r(), peak=0.5, f_lo=500, f_hi=3200, air=0.25), t - 0.21, lufs, 0.0)
    def lift(t, d, lufs=-36):  # a rising air for the crane up
        n = ns(d); tt = np.arange(n) / SR; x = bp(colored(n, r(), 0.0), 400, 3000) * env(n, [(0, 0), (d * 0.7, 1), (d, 0)])
        ev(x, t, lufs)
    def applause(t0, t1, lufs):
        d = t1 - t0
        if d > 0.05: x = mono(G.applause(d, r(), 40)); ev(span(x, d, 0.25), t0, lufs)
    def thud(t, lufs): ev(lp(noise(0.25, 40, 400, -1.0), 300), t, lufs)

    def whir(t, d, lufs, f0=300.0, p=0.0):  # a robot servo
        n = ns(d); tt = np.arange(n) / SR; f = f0 + 120 * np.sin(np.pi * tt / d)
        x = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * env(n, [(0, 0), (0.03, 1), (d - 0.05, 1), (d, 0)])
        ev(lp(x, 2500), t, lufs, p)
    def motor(t0, t1, lufs, f0=55.0):
        d = t1 - t0
        if d <= 0.05: return
        n = ns(d); tt = np.arange(n) / SR
        x = sum(np.sin(2 * np.pi * f0 * k * tt) / k for k in (1, 2, 3)) * (0.8 + 0.2 * np.sin(2 * np.pi * 3.1 * tt)) + 0.5 * lp(colored(n, r(), -0.5), 600)
        ev(span(x, d, 0.15), t0, lufs)
    def clack(t, lufs, p=0.2):  # a typewriter key
        n = ns(0.05); tt = np.arange(n) / SR; ev((bp(colored(n, r(), 0.0), 800, 5000) + 0.5 * np.sin(2 * np.pi * 1400 * tt)) * np.exp(-tt * 90), t, lufs, p)
    def paper(t, lufs, p=0.0):  # a sticky note pressed on cork
        ev(noise(0.09, 600, 4000, 0.2, [(0, 0), (0.005, 1), (0.09, 0)]), t, lufs, p)
    def ticker(t0, t1, lufs):  # the counter rolling: ticks that speed up
        t = t0; k = 0
        while t < t1:
            ev(noise(0.015, 2500, 8000, 0.0, [(0, 0), (0.001, 1), (0.015, 0)]), t, lufs + k * 0.15, 0.1); k += 1
            t += max(0.025, 0.12 * (1 - (t - t0) / max(0.01, t1 - t0)) + 0.02)
    def boxthud(t, lufs, p=0.4): ev(lp(noise(0.18, 60, 900, -0.6), 700), t, lufs, p)
    def swish(t, lufs, p=0.0): ev(noise(0.22, 1500, 7000, 0.3, [(0, 0), (0.08, 1), (0.22, 0)]), t, lufs, p)

    def squelch(t, lufs, p=0.0):  # mayonnaise worked into hair
        n = ns(0.2); tt = np.arange(n) / SR; f = 420 - 250 * tt / 0.2 + 60 * np.sin(2 * np.pi * 23 * tt)
        ev((bp(colored(n, r(), -0.3), 250, 1800) * (0.5 + 0.5 * np.sin(2 * np.pi * 31 * tt)) + 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR)) * env(n, [(0, 0), (0.05, 1), (0.13, 0.7), (0.2, 0)]), t, lufs, p)
    def rubs(t0, t1, lufs, p=0.0):
        t = t0
        while t < t1: squelch(t, lufs + float(R.uniform(-2, 0)), p); t += 0.333
    def pop(t, lufs, f0=420.0, p=0.0):
        n = ns(0.09); tt = np.arange(n) / SR; ev(np.sin(2 * np.pi * np.cumsum(f0 * (1 + 6 * tt)) / SR) * np.exp(-tt * 40), t, lufs, p)
    def jar_down(t, lufs, p=0.0):
        ev(G.clink(r(), 1500, 0.1, 0.7), t, lufs, p); ev(lp(noise(0.12, 80, 700, -0.5), 600), t, lufs - 2, p)
    def whisking(t0, t1, lufs):
        t = t0
        while t < t1: ev(noise(0.11, 900, 5000, 0.2, [(0, 0), (0.05, 1), (0.11, 0)]), t, lufs, 0.15 * np.sin(t * 9)); ev(G.clink(r(), float(R.uniform(2200, 2800)), 0.03, 0.4), t, lufs - 9, 0.1); t += 0.16
    def crack(t, lufs, p=0.0):
        for k in range(4): ev(noise(0.018, 1500, 8000, 0.0, [(0, 0), (0.001, 1), (0.018, 0)]), t + 0.017 * k, lufs - k, p)
        squelch(t + 0.08, lufs - 5, p)
    def waves(t0, t1, lufs):
        d = t1 - t0
        if d <= 0.05: return
        n = ns(d); tt = np.arange(n) / SR
        ev(span(bp(colored(n, r(), -0.8), 150, 1800) * (0.35 + 0.65 * np.sin(np.pi * tt / 1.9) ** 2), d, 0.2), t0, lufs)
    def horn(t, lufs):
        n = ns(1.1); tt = np.arange(n) / SR
        ev(lp(sum(np.sin(2 * np.pi * f * tt) for f in (98, 147, 196)), 700) * env(n, [(0, 0), (0.15, 1), (0.8, 0.9), (1.1, 0)]), t, lufs, 0.4)
    def squeak(t, lufs, f0=1500.0, d=0.16, p=0.0):  # rubber on boards
        n = ns(d); tt = np.arange(n) / SR; f = f0 * (1 + 0.35 * tt / d) + 60 * np.sin(2 * np.pi * 47 * tt)
        x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.4 + np.sin(2 * np.pi * np.cumsum(f) / SR)
        ev(lp(x, 4200) * env(n, [(0, 0), (0.015, 1), (d * 0.7, 0.8), (d, 0)]), t, lufs, p)
    def suck(t, lufs, p=0.0): squelch(t, lufs, p); pop(t + 0.07, lufs - 2, 260, p)
    def floorhit(t, lufs, p=0.0): thud(t, lufs, ); boxthud(t, lufs - 3, p)
    def bounce(t, lufs, p=0.0): ev(lp(noise(0.12, 70, 900, -0.8), 600), t, lufs, p); pop(t, lufs - 5, 130, p)
    def runs(t0, t1, lufs, gap, p0, p1):
        t = t0
        while t < t1: ev(G.stroll_step(r(), 0.4), t, lufs, p0 + (p1 - p0) * (t - t0) / (t1 - t0)); t += gap
    def rustle(t, d, lufs, p=0.0): ev(noise(d, 900, 6500, 0.2, [(0, 0), (d * 0.3, 1), (d * 0.55, 0.45), (d * 0.8, 0.8), (d, 0)]), t, lufs, p)  # a page, clothes
    def cardboard(t, lufs, p=0.0): ev(noise(0.22, 180, 1800, -0.4, [(0, 0), (0.03, 1), (0.1, 0.4), (0.22, 0)]), t, lufs, p)
    def clink(t, lufs, p=0.0, f0=2400, d=0.05): ev(G.clink(r(), f0, d, 0.6), t, lufs, p)  # a fork, a glass
    def giggle(t, n0, lufs, f0=420, p=0.0, gap=0.13):  # n0 small voiced puffs that fall: f0 200 a man, 420 a woman, 560 a child
        for k in range(n0):
            n = ns(0.1); tt = np.arange(n) / SR; f = f0 * (1.12 - 0.05 * k) * (1 - 0.8 * tt)
            ph = 2 * np.pi * np.cumsum(f) / SR; x = sum(np.sin(h * ph) / h ** 1.2 for h in range(1, 9)); x = 0.5 * bp(x, 500, 1100) + 0.4 * x + 0.35 * bp(colored(n, r(), 0.0), 900, 3500)
            ev(x * env(n, [(0, 0), (0.015, 1), (0.055, 0.6), (0.1, 0)]), t + gap * k, lufs - 0.7 * k, p, lpf=3800)
    def splot(t, lufs, p=0.0):  # wet food landing
        ev(noise(0.16, 200, 1500, -0.5, [(0, 0), (0.006, 1), (0.06, 0.4), (0.16, 0)]), t, lufs, p); pop(t + 0.03, lufs - 3, 170, p)
    def slurp(t, d, lufs, p=0.0):
        n = ns(d); tt = np.arange(n) / SR; f = 500 + 900 * (tt / d) ** 2
        x = bp(colored(n, r(), 0.2), 700, 4000) * (0.6 + 0.4 * np.sin(2 * np.pi * 26 * tt)) + 0.25 * np.sin(2 * np.pi * np.cumsum(f) / SR)
        ev(x * env(n, [(0, 0), (d * 0.2, 0.6), (d * 0.9, 1), (d, 0)]), t, lufs, p)
    def sniff(t, lufs, p=0.0): ev(noise(0.17, 1200, 6000, 0.3, [(0, 0), (0.09, 1), (0.17, 0)]), t, lufs, p)
    def click(t, lufs, p=0.0): ev(noise(0.012, 1500, 8000, 0.0, [(0, 0), (0.001, 1), (0.012, 0)]), t, lufs, p); clink(t + 0.02, lufs - 5, p, 1900, 0.03)
    def bark(t, lufs, p=0.2):
        n = ns(0.13); tt = np.arange(n) / SR; f = 520 * np.exp(-tt * 5); ph = 2 * np.pi * np.cumsum(f) / SR
        x = sum(np.sin(h * ph) / h for h in range(1, 10)) + 0.6 * bp(colored(n, r(), 0.0), 500, 2500); ev(lp(x, 2600) * env(n, [(0, 0), (0.012, 1), (0.06, 0.6), (0.13, 0)]), t, lufs, p)
    def birds(t0, t1, lufs): ev(span(mono(G.bird_chirps(t1 - t0, r(), 0.5)), t1 - t0, 0.15), t0, lufs)

    # ---------------- the sound of each place ----------------
    KINDS = {
        "home": lambda a, b: (roomtone(a, b, -49, 300), tick(a + 0.3, b, -50)),
        "kitchen": lambda a, b: (roomtone(a, b, -48, 350), hum(a, b, -57, 60.0)),
        "day room": lambda a, b: (roomtone(a, b, -48, 400), birds(a, b, -50)),
        "office": lambda a, b: (roomtone(a, b, -50, 260), typing(a, b, -52)),
        "workshop": lambda a, b: (roomtone(a, b, -50, 300), tick(a + 0.3, b, -53)),
        "cafe": lambda a, b: (roomtone(a, b, -50), crowd(a, b, -46, bases=(140, 190, 240, 300))),
        "shop": lambda a, b: (roomtone(a, b, -48, 500), crowd(a, b, -52)),
        "hall": lambda a, b: (roomtone(a, b, -48, 500), crowd(a, b, -46, bases=(200, 250, 300, 350), rate=5.2)),
        "party": lambda a, b: (crowd(a, b, -42, bases=(220, 270, 320, 360), rate=5.6), applause(a, b, -42)),
        "night": lambda a, b: (crickets(a, b, -46), breeze(a, b, -48)),
        "street": lambda a, b: (traffic(a, b, -44), crowd(a, b, -52)),
        "park": lambda a, b: (breeze(a, b, -47), birds(a, b, -45)),
        "sea": lambda a, b: (waves(a, b, -41), breeze(a, b, -50)),
        "quiet": lambda a, b: roomtone(a, b, -49, 300),
    }
    for i, (word, kind) in enumerate(places):
        a = 0.0 if word == 0 else s(word); b = s(places[i + 1][0]) if i + 1 < len(places) else DUR + 0.1
        if kind not in KINDS: raise SystemExit(f"no such place sound: {kind}. There is: {', '.join(KINDS)}")
        KINDS[kind](a, b)

    # ---------------- music ----------------
    mus = np.zeros((2, N))
    def add(x, t, p=0.0, g=1.0, loop=False):
        """a note. loop: what rings past the end comes back at the start"""
        if not loop and (t >= DUR or t < -1): return
        x = pan(x, p) if np.ndim(x) == 1 else x
        if not loop: place(mus, x, max(0.0, t), g); return
        k = ns(t % DUR); m = min(x.shape[1], N - k); mus[:, k:k + m] += g * x[:, :m]
        if m < x.shape[1]: rest = x[:, m:m + N]; mus[:, :rest.shape[1]] += g * rest
    def kick(vel=0.6):
        n = ns(0.3); tt = np.arange(n) / SR; f = 48 + 80 * np.exp(-tt * 28); return vel * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9)
    def snap(vel=0.5):
        n = ns(0.16); tt = np.arange(n) / SR; return vel * (bp(colored(n, r(), 0.0), 1200, 6000) * np.exp(-tt * 40) + 0.4 * np.sin(2 * np.pi * 200 * tt) * np.exp(-tt * 30))
    def shaker(vel=0.25): n = ns(0.07); return vel * hp(colored(n, r(), 0.0), 5000) * env(n, [(0, 0), (0.02, 1), (0.07, 0)])
    def groove(t0, t1, bars, chords, melody, bpm=104, level=1.0, drums=True, mel="pluck"):
        """Lively: plucked chords on the beat, drums, a tune. bars: ["D", "Bm", "G", "A"], going round; chords: {"D": (38, (62, 66, 69))} = the bass, three
        chord tones; melody: one list of (beat, note) for each bar; mel: "pluck", "glock" or None (no tune). Call it once for each part of the film"""
        Q = 60.0 / bpm; BAR = 4 * Q
        k = int(np.floor(t0 / BAR))
        while True:
            t = k * BAR
            if t >= t1 - 0.02: return
            bass, tri = chords[bars[k % len(bars)]]
            for beat in range(4):
                tb = t + beat * Q
                if tb < t0 - 1e-6 or tb >= t1: continue
                if drums:
                    if beat in (0, 2): add(kick(0.4 * level), tb, 0.0)
                    if beat in (1, 3): add(snap(0.24 * level), tb, 0.1)
                    add(shaker(0.14 * level), tb + Q / 2, -0.3)
                add(I.pluck(F(bass), 0.5 * level, r(), 0.45, bright=0.3), tb + (Q / 2 if beat == 3 else 0), -0.05)
                for e2 in (0, 0.5):
                    if tb + e2 * Q < t1: [add(I.pluck(F(m), 0.13 * level, r(), 0.3, bright=0.75), tb + e2 * Q + 0.008 * i, 0.3 - 0.15 * i, 0.7) for i, m in enumerate(tri)]
                if mel:
                    for (bb, m) in melody[k % len(melody)]:
                        if beat <= bb < beat + 1:
                            tm = t + bb * Q
                            if t0 <= tm < t1: add(I.pluck(F(m), 0.36 * level, r(), 1.1, bright=0.85, pos=0.08) if mel == "pluck" else I.glock(F(m + 12), 0.2 * level, r()), tm, 0.2, 0.8)
            k += 1
    def picked(bars, chords, melody, fill):
        """Warm: a picked guitar, soft pads, a vibraphone tune. The bars fill the film exactly, so it loops.
        bars: ["G", "Em", ...] about 2.6 to 3.4 s each (len(bars) = the film's length / 3); chords: {"G": (43, (55, 59, 62, 67))} = the bass, four
        chord tones; melody: {bar: [(beat, note), ...]}; fill(t): 1 a few bare notes, 2 picking, 3 picking with bass and shaker"""
        BAR = DUR / len(bars); Q = BAR / 4; PICK = [0, 2, 3, 1, 2, 3, 1, 2]
        def note(x, t, p=0.0, g=1.0): add(x, t, p, g, loop=True)
        for b, name in enumerate(bars):
            t = b * BAR; bass, tones = chords[name]
            note(I.pad([F(m) for m in tones[:3]], BAR * 1.05, 0.30 if fill(t + 0.1) > 1 else 0.42, r(), 0.5, 0.9), t, 0.0, 0.55)
            for k in range(8):
                te = t + k * Q / 2 + (0.02 if k % 2 else 0); L = fill(te)
                if L == 1 and k % 2: continue
                note(I.pluck(F(tones[PICK[k]] + 12), (0.30 if L > 1 else 0.34) * float(R.uniform(0.85, 1.1)), r(), 0.9 if L > 1 else 1.5, bright=0.6, pos=0.2), te + float(R.uniform(-0.006, 0.006)), 0.22 - 0.06 * PICK[k], 0.9)
                if k == 0 or (k == 4 and L > 1): note(I.pluck(F(bass), 0.6, r(), 1.3, bright=0.35), te, -0.05, 0.9)
                if L == 3:
                    if k % 2: note(shaker(0.10), te, -0.3)
                    if k in (0, 4): note(kick(0.22), te)
                    if k in (2, 6): note(shaker(0.17), te, 0.2)
            for beat, m in melody.get(b, []):
                if fill(t + beat * Q) == 1 and beat % 1: continue
                note(I.vibes(F(m), 0.30, r(), dur=1.7), t + beat * Q, 0.25, 0.62)

    # ---------------- the mix ----------------
    def finish(music=-11.0, effects=-14.0, hall=0.9):
        """music, effects: how far under the voice, in LU. The music ducks 5 dB more while words are spoken"""
        fx = hp(sfx + 0.14 * convolve_st(sfx.mean(0), make_ir(0.5, 3, pre=0.01, hf=1.6))[:, :N], 30, 2)
        mu = hp(mus + 0.14 * convolve_st(mus.mean(0), make_ir(hall, 7, pre=0.015, hf=1.4))[:, :N], 60, 2)
        vo = np.zeros((2, N))
        vv, sr = read_wav(VOICE); assert sr == SR, sr
        vv = st(vv if np.ndim(vv) == 1 else vv.mean(0) if vv.shape[0] <= 2 else vv.mean(1))
        place(vo, vv[:, :N], 0.0)
        sents, cur = [], []
        for w in W:
            cur.append(w)
            if (w.get("p") or "")[-1:] in (".", "?", "!", ":", ",", "…") or w["w"][-1] in ".?!:,": sents.append((cur[0]["s"], cur[-1]["e"])); cur = []
        if cur: sents.append((cur[0]["s"], cur[-1]["e"]))
        rms = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9)
        lv = [rms(vo[0, ns(a): max(ns(a) + 10, ns(c))]) for a, c in sents]; med = float(np.median(lv))
        gv = np.zeros(N); edges = [0.0] + [(sents[i][1] + sents[i + 1][0]) / 2 for i in range(len(sents) - 1)] + [DUR]
        for i, (a, c) in enumerate(sents): gv[ns(edges[i]): ns(edges[i + 1])] = float(np.clip(med - lv[i], -4.0, 6.0))
        vo *= dbg(ndimage.uniform_filter1d(gv, ns(0.12), mode="nearest"))[None, :]
        vo *= dbg(-16.0 - integrated(vo))
        on = np.zeros(N)
        for w in W: on[max(0, ns(w["s"] - 0.08)): min(N, ns(w["e"] + 0.12))] = 1
        mu *= dbg(-5.0 * ndimage.uniform_filter1d(on, ns(0.25), mode="nearest"))[None, :]
        mu *= dbg(-16.0 + music - integrated(mu))
        fx *= dbg(-16.0 + effects - integrated(fx))
        mix = vo + mu + fx
        mix *= dbg(-15.0 - integrated(mix))
        c = dbg(-3.0); mix = np.where(np.abs(mix) > 0.7 * c, np.sign(mix) * (0.7 * c + 0.3 * c * np.tanh((np.abs(mix) - 0.7 * c) / (0.3 * c))), mix)
        k = ns(0.003); mix[:, :k] *= np.linspace(0, 1, k)[None, :]; mix[:, -k:] *= np.linspace(1, 0, k)[None, :]
        write_wav(os.path.join(HERE, "mix.wav"), mix)
        print("mix LUFS %.1f  TP %.1f dB | voice %.1f music %.1f sfx %.1f | %.3f s (%d frames)" % (integrated(mix), true_peak(mix), integrated(vo), integrated(mu), integrated(fx), mix.shape[1] / SR, round(DUR * 30)))

    return SimpleNamespace(**locals())
