# Soundtrack of the example film (the octopus shoe): audio/mix.wav. It loops: no fade, no end chord.
# Mix: bed 13-15 LU under the voice, -5 dB duck under words, SFX well under, per-sentence levelling.
import os, sys, json
import numpy as np
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from dsp import SR, ns, dbg, rng, lp, hp, bp, colored, place, pan, st, norm_to, integrated, true_peak, read_wav, write_wav, make_ir, convolve_st
import instruments as I
import sfx_gen as G

VDIR = os.path.join(HERE, "..", "voice")
F = I.m2f
fr = lambda s: round(s * 30) / 30
CLIP = 0.0
PLACES = [(0, 'store'), (5, 'city'), (8, 'store'), (12, 'street'), (23, 'work'), (33, 'gym'), (58, 'home'), (83, 'court'), (89, 'work'), (98, 'court'), (124, 'work'), (131, 'court'), (141, 'win'), (152, 'street'), (160, 'city'), (175, 'home'), (185, 'store')]

def build():
    W = [dict(w, s=w["s"] + CLIP, e=w["e"] + CLIP) for w in json.load(open(os.path.join(VDIR, "words.json")))]
    clip_wav = os.path.join(HERE, "clip.wav"); has_clip = os.path.exists(clip_wav)
    DUR = fr(W[-1]["e"] + 0.27); N = ns(DUR)
    R = rng(1050)
    def r(): return rng(int(R.integers(1 << 30)))
    def s(i): return W[i]["s"]
    def e(i): return W[i]["e"]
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

    # ---------------- ambience by place ----------------
    segs = []
    for i, (k, pl) in enumerate(PLACES):
        t0 = 0.0 if k == 0 else s(k)
        t1 = DUR + 0.1 if i + 1 == len(PLACES) else s(PLACES[i + 1][0])
        segs.append((CLIP if (i == 0 and has_clip) else t0, t1, pl))
    for i, (t0, t1, pl) in enumerate(segs):
        if i > 0: whoosh(t0, -33)
        if pl == 'store': roomtone(t0, t1, -48, 500); crowd(t0, t1, -52)
        elif pl == 'barber': roomtone(t0, t1, -50, 300); tick(t0 + 0.2, t1, -50)
        elif pl == 'street': crickets(t0, t1, -52); crowd(t0, t1, -54)
        elif pl == 'diner': crowd(t0, t1, -46, bases=(140, 190, 240, 300)); roomtone(t0, t1, -50)
        elif pl == 'ship': waves(t0, t1, -41); breeze(t0, t1, -50)
        elif pl == 'kitchen': roomtone(t0, t1, -48, 500); crickets(t0, t1, -58)
        elif pl == 'toys': crowd(t0, t1, -48, bases=(260, 300, 340, 380))
        elif pl == 'shop': roomtone(t0, t1, -50); crowd(t0, t1, -52)
        elif pl == 'ware': roomtone(t0, t1, -46, 260); breeze(t0, t1, -52)
        elif pl == 'dock': motor(t0, t1, -50); roomtone(t0, t1, -48, 400)
        elif pl == 'office': roomtone(t0, t1, -50, 260); typing(t0, t1, -52)
        elif pl == 'studio': roomtone(t0, t1, -50, 300); tick(t0 + 0.3, t1, -52)
        elif pl == 'stand': crowd(t0, t1, -44, rate=5.0); crickets(t0, t1, -56)
        elif pl == 'protest': crowd(t0, t1, -39, bases=(150, 200, 260, 310, 350), rate=5.6); traffic(t0, t1, -50)
        elif pl == 'party': crowd(t0, t1, -42, bases=(220, 270, 320, 360), rate=5.6); applause(t0, t1, -42)
        elif pl == 'stage': roomtone(t0, t1, -50, 300); crowd(t0, t1, -53)
        elif pl == 'room': roomtone(t0, t1, -50, 300); tick(t0 + 0.3, t1, -52)
        elif pl == 'work': roomtone(t0, t1, -50, 300); tick(t0 + 0.3, t1, -53)
        elif pl == 'home': roomtone(t0, t1, -51, 300); crickets(t0, t1, -53)
        elif pl == 'gym': roomtone(t0, t1, -48, 500)
        elif pl == 'court': roomtone(t0, t1, -48, 500); crowd(t0, t1, -46, bases=(200, 250, 300, 350), rate=5.2)
        elif pl == 'win': crowd(t0, t1, -41, bases=(220, 270, 320, 360), rate=5.8); applause(t0, t1, -40)
        elif pl == 'press': roomtone(t0, t1, -50, 300); crowd(t0, t1, -51)
        elif pl == 'city': traffic(t0, t1, -43); crowd(t0, t1, -50)

    # ---------------- events ----------------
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
    suck(s(0) + 0.25, -39, -0.3); suck(s(3), -40, 0.3); suck(s(11), -36, 0.0); sparkle(s(6), -42, 0.1)
    lift(s(12), 1.2, -44); steps(s(14), s(17), -47, 0.5, -0.4); sparkle(s(19), -40, 0.0)
    swish(s(25), -43, 0.2); marker(s(29), 0.5, -46, 0.3); sparkle(s(32), -42, 0.2)
    swish(s(34) - 0.05, -43, -0.2); swish(s(42) - 0.1, -41, 0.2); swish(s(44), -36, 0.1)
    floorhit(s(48) + 0.04, -31, 0.0); boxthud(s(48) + 0.34, -39); boxthud(s(48) + 0.5, -43)
    pop(s(56), -41, 420, 0.0)
    for k, i in enumerate((61, 65, 67)): ev(G.clink(r(), 2200 + 300 * k, 0.05, 0.6), s(i), -45, 0.2)
    pop(s(70), -40, 520, 0.2); suck(s(75), -38, 0.1); suck(s(76) + 0.15, -40, -0.1); sparkle(s(77), -42, 0.0)
    pop(s(79), -41, 440, -0.2)
    for k in range(3): squeak(s(84) + 0.24 * k, -43, 1100 + 120 * k, 0.12, 0.4)
    suck(s(86), -39)
    t = s(89) + 0.1
    while t < s(94): ev(G.clink(r(), 900, 0.05, 0.9), t, -42, -0.2); boxthud(t, -43, -0.2); t += 0.5
    suck(s(96), -38); sparkle(s(97), -41, 0.1)
    applause(s(98), s(101), -43); squeak(s(98), -40, 1400)
    for k in range(4): squeak(s(101) + 0.12 + 0.35 * k, -40, 900 + 150 * (k % 2), 0.18, 0.0)
    runs(s(105), s(111) - 0.03, -39, 0.19, -0.5, 0.0)
    squeak(s(111) - 0.02, -33, 1700, 0.24); suck(s(111) + 0.05, -35)
    swish(s(113), -35, 0.1); swish(s(113) + 0.12, -38, 0.3); floorhit(s(117) + 0.1, -31, 0.4)
    for i, tt in enumerate((s(119) + 0.4, s(120) + 0.42, s(121) + 0.37, s(121) + 0.52)): squeak(tt - 0.42, -40, 1300 + 150 * i, 0.12, 0.3 - 0.2 * i); floorhit(tt, -33 - i, 0.3 - 0.2 * i)
    marker(s(126), s(130) - s(126), -44, -0.3); chime = s(130) + 0.1; sparkle(chime, -39, -0.1)
    runs(s(131), s(137), -40, 0.2, -0.5, 0.0); squeak(s(137) + 0.02, -36, 1600, 0.2); pop(s(138), -41, 440); applause(s(138), s(141), -44)
    for k in range(3): bounce(s(143) + 0.42 * k, -42, 0.2)
    sparkle(s(146), -38, 0.0); stars5(s(148), -43)
    lift(s(154), 1.4, -40); stamp(s(159), -37); chiching(s(166), -45); sparkle(s(172), -42, 0.2)
    ev(G.clink(r(), 2400, 0.05, 0.6), s(179), -45, 0.2); pop(s(184), -42, 460, 0.1); suck(s(186), -38)
    rv = make_ir(0.5, 3, pre=0.01, hf=1.6)
    sfx = hp(sfx + 0.14 * convolve_st(sfx.mean(0), rv)[:, :N], 30, 2)

    # ---------------- music (original: D major, 104 bpm) ----------------
    mus = np.zeros((2, N)); Q = 60.0 / 104; BAR = 4 * Q
    def add(x, t, p=0.0, g=1.0):
        if t >= DUR or t < -1: return
        place(mus, pan(x, p) if np.ndim(x) == 1 else x, max(0.0, t), g)
    def kick(vel=0.6):
        n = ns(0.3); tt = np.arange(n) / SR; f = 48 + 80 * np.exp(-tt * 28); return vel * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 9)
    def snap(vel=0.5):
        n = ns(0.16); tt = np.arange(n) / SR; return vel * (bp(colored(n, r(), 0.0), 1200, 6000) * np.exp(-tt * 40) + 0.4 * np.sin(2 * np.pi * 200 * tt) * np.exp(-tt * 30))
    def shaker(vel=0.25): n = ns(0.07); return vel * hp(colored(n, r(), 0.0), 5000) * env(n, [(0, 0), (0.02, 1), (0.07, 0)])
    CH = {"D": (38, (62, 66, 69)), "Bm": (35, (62, 66, 71)), "G": (43, (62, 67, 71)), "A": (45, (61, 64, 69)), "Em": (40, (64, 67, 71)), "F#m": (42, (61, 66, 69))}
    PROG = ["D", "Bm", "G", "A"]; PROG_MIN = ["Bm", "G", "Em", "F#m"]
    MEL = [[(0, 74), (0.5, 76), (1, 78), (2, 81), (3, 78)], [(0, 74), (1, 78), (1.5, 76), (2, 74), (3, 71)], [(0, 71), (0.5, 74), (1, 76), (2, 79), (3, 76)], [(0, 76), (1, 78), (2, 81), (2.5, 79), (3, 76)]]
    def groove(t0, t1, level=1.0, drums=True, mel="pluck", minor=False):
        k = int(np.floor(t0 / BAR))
        while True:
            t = k * BAR
            if t >= t1 - 0.02: return
            bass, tri = CH[(PROG_MIN if minor else PROG)[k % 4]]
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
                    for (bb, m) in MEL[k % 4]:
                        if beat <= bb < beat + 1:
                            tm = t + bb * Q
                            if t0 <= tm < t1: add(I.pluck(F(m), 0.36 * level, r(), 1.1, bright=0.85, pos=0.08) if mel == "pluck" else I.glock(F(m + 12), 0.2 * level, r()), tm, 0.2, 0.8)
            k += 1
    groove(0.0, s(42), 1.0, True, "pluck")
    groove(s(42), s(58), 0.85, True, None, minor=True)
    groove(s(58), s(89), 0.85, False, "glock")
    groove(s(89), s(101), 1.0, True, "pluck")
    groove(s(101), s(124), 0.95, True, "pluck", minor=True)
    groove(s(124), s(141), 1.0, True, "glock")
    groove(s(141), s(175), 1.05, True, "pluck")
    groove(s(175), DUR + BAR, 1.0, True, "pluck")
    hall = make_ir(0.8, 7, pre=0.015, hf=1.4)
    mus = hp(mus + 0.12 * convolve_st(mus.mean(0), hall)[:, :N], 35, 2)

    # ---------------- mix ----------------
    vo = np.zeros((2, N))
    vv, sr = read_wav(os.path.join(VDIR, "voice.wav")); assert sr == SR, sr
    vv = st(vv if np.ndim(vv) == 1 else vv.mean(0) if vv.shape[0] <= 2 else vv.mean(1))
    place(vo, vv[:, :N - ns(CLIP)], CLIP)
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
    mus *= dbg(-5.0 * ndimage.uniform_filter1d(on, ns(0.25), mode="nearest"))[None, :]
    mus *= dbg((-16.0 - 13.0) - integrated(mus))
    sfx *= dbg(-30.0 - integrated(sfx))
    mix = vo + mus + sfx
    if has_clip:
        cc, sr = read_wav(clip_wav); assert sr == SR, sr
        cc = st(cc) if np.ndim(cc) == 1 else (cc if cc.shape[0] <= 2 else cc.T)
        cc = norm_to(cc[:, :ns(CLIP + 0.03)], -17.0, "momentary"); cc = cc * env(cc.shape[1], [(0, 1), (CLIP, 1), (CLIP + 0.03, 0)])[None, :]
        place(mix, cc, 0.0)
    mix *= dbg(-15.0 - integrated(mix))
    c = dbg(-3.0); mix = np.where(np.abs(mix) > 0.7 * c, np.sign(mix) * (0.7 * c + 0.3 * c * np.tanh((np.abs(mix) - 0.7 * c) / (0.3 * c))), mix)
    k = ns(0.003); mix[:, :k] *= np.linspace(0, 1, k)[None, :]; mix[:, -k:] *= np.linspace(1, 0, k)[None, :]
    write_wav(os.path.join(HERE, "mix.wav"), mix)
    print("mix LUFS %.1f  TP %.1f dB | voice %.1f music %.1f sfx %.1f | %.3f s (%d frames)" % (integrated(mix), true_peak(mix), integrated(vo), integrated(mus), integrated(sfx), mix.shape[1] / SR, round(DUR * 30)))


build()
