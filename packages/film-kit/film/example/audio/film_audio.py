# Soundtrack of the example film (the octopus shoe): audio/mix.wav. It loops: no fade, no end chord.
from track import track, F, G, I

T = track([(0, "shop"), (5, "street"), (8, "shop"), (12, "night"), (23, "workshop"), (33, "hall"), (58, "home"), (83, "hall"), (89, "workshop"), (98, "hall"), (124, "workshop"),
           (131, "hall"), (141, "party"), (152, "night"), (160, "street"), (175, "home"), (185, "shop")])
s, DUR = T.s, T.DUR

# what people do, on its word
T.suck(s(0) + 0.25, -39, -0.3); T.suck(s(3), -40, 0.3); T.suck(s(11), -36, 0.0); T.sparkle(s(6), -42, 0.1)
T.lift(s(12), 1.2, -44); T.steps(s(14), s(17), -47, 0.5, -0.4); T.sparkle(s(19), -40, 0.0)
T.swish(s(25), -43, 0.2); T.marker(s(29), 0.5, -46, 0.3); T.sparkle(s(32), -42, 0.2)
T.swish(s(34) - 0.05, -43, -0.2); T.swish(s(42) - 0.1, -41, 0.2); T.swish(s(44), -36, 0.1)
T.floorhit(s(48) + 0.04, -31, 0.0); T.boxthud(s(48) + 0.34, -39); T.boxthud(s(48) + 0.5, -43)
T.pop(s(56), -41, 420, 0.0)
for k, i in enumerate((61, 65, 67)): T.ev(G.clink(T.r(), 2200 + 300 * k, 0.05, 0.6), s(i), -45, 0.2)
T.pop(s(70), -40, 520, 0.2); T.suck(s(75), -38, 0.1); T.suck(s(76) + 0.15, -40, -0.1); T.sparkle(s(77), -42, 0.0)
T.pop(s(79), -41, 440, -0.2)
for k in range(3): T.squeak(s(84) + 0.24 * k, -43, 1100 + 120 * k, 0.12, 0.4)
T.suck(s(86), -39)
t = s(89) + 0.1
while t < s(94): T.ev(G.clink(T.r(), 900, 0.05, 0.9), t, -42, -0.2); T.boxthud(t, -43, -0.2); t += 0.5
T.suck(s(96), -38); T.sparkle(s(97), -41, 0.1)
T.applause(s(98), s(101), -43); T.squeak(s(98), -40, 1400)
for k in range(4): T.squeak(s(101) + 0.12 + 0.35 * k, -40, 900 + 150 * (k % 2), 0.18, 0.0)
T.runs(s(105), s(111) - 0.03, -39, 0.19, -0.5, 0.0)
T.squeak(s(111) - 0.02, -33, 1700, 0.24); T.suck(s(111) + 0.05, -35)
T.swish(s(113), -35, 0.1); T.swish(s(113) + 0.12, -38, 0.3); T.floorhit(s(117) + 0.1, -31, 0.4)
for i, tt in enumerate((s(119) + 0.4, s(120) + 0.42, s(121) + 0.37, s(121) + 0.52)): T.squeak(tt - 0.42, -40, 1300 + 150 * i, 0.12, 0.3 - 0.2 * i); T.floorhit(tt, -33 - i, 0.3 - 0.2 * i)
T.marker(s(126), s(130) - s(126), -44, -0.3); chime = s(130) + 0.1; T.sparkle(chime, -39, -0.1)
T.runs(s(131), s(137), -40, 0.2, -0.5, 0.0); T.squeak(s(137) + 0.02, -36, 1600, 0.2); T.pop(s(138), -41, 440); T.applause(s(138), s(141), -44)
for k in range(3): T.bounce(s(143) + 0.42 * k, -42, 0.2)
T.sparkle(s(146), -38, 0.0); T.stars5(s(148), -43)
T.lift(s(154), 1.4, -40); T.stamp(s(159), -37); T.chiching(s(166), -45); T.sparkle(s(172), -42, 0.2)
T.ev(G.clink(T.r(), 2400, 0.05, 0.6), s(179), -45, 0.2); T.pop(s(184), -42, 460, 0.1); T.suck(s(186), -38)

# the music: D major, 104 beats a minute; minor while things go wrong
CHORDS = {"D": (38, (62, 66, 69)), "Bm": (35, (62, 66, 71)), "G": (43, (62, 67, 71)), "A": (45, (61, 64, 69)), "Em": (40, (64, 67, 71)), "F#m": (42, (61, 66, 69))}
UP, DOWN = ["D", "Bm", "G", "A"], ["Bm", "G", "Em", "F#m"]
TUNE = [[(0, 74), (0.5, 76), (1, 78), (2, 81), (3, 78)], [(0, 74), (1, 78), (1.5, 76), (2, 74), (3, 71)], [(0, 71), (0.5, 74), (1, 76), (2, 79), (3, 76)], [(0, 76), (1, 78), (2, 81), (2.5, 79), (3, 76)]]
for a, b, bars, level, drums, mel in [(0, 42, UP, 1.0, True, "pluck"), (42, 58, DOWN, 0.85, True, None), (58, 89, UP, 0.85, False, "glock"), (89, 101, UP, 1.0, True, "pluck"),
                                      (101, 124, DOWN, 0.95, True, "pluck"), (124, 141, UP, 1.0, True, "glock"), (141, 175, UP, 1.05, True, "pluck")]:
    T.groove(s(a) if a else 0.0, s(b), bars, CHORDS, TUNE, 104, level, drums, mel)
T.groove(s(175), DUR + 3, UP, CHORDS, TUNE)
T.finish(music=-13)
