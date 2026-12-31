# SAMPLE: the soundtrack, audio/mix.wav. Replace the places, the events and the music with your film's own.
from track import track

T = track([(0, "home"), (12, "night")])  # the places, by the number of the word they start on
s, DUR = T.s, T.DUR

# what people do, on its word: quiet, -34 to -44
T.buzz(s(1), -40); T.giggle(s(3), 4, -38, 420)
T.rustle(s(7), 0.4, -38); T.tap(s(14), -34); T.steps(s(16), DUR - 0.2, -42)

# the music: warm and picked, in G. fill: 1 a few bare notes, 2 picking, 3 with bass and shaker
CHORDS = {"G": (43, (55, 59, 62, 67)), "Em": (40, (55, 59, 64, 67)), "C": (48, (55, 60, 64, 67)), "D": (50, (57, 62, 66, 69))}
BARS = (["G", "Em", "C", "D"] * 9)[: max(4, round(DUR / 3 / 4) * 4)]
TUNE = {0: [(0, 74), (1.5, 71)], 1: [(0, 71), (2, 67)], 2: [(0, 72), (1, 74), (2, 76)], 3: [(0, 74), (2, 69)]}
T.picked(BARS, CHORDS, {b: TUNE[b % 4] for b in range(len(BARS)) if b % 8 < 4}, lambda t: 1 if t < s(3) else 2 if t < s(12) else 3)
T.finish(music=-11)
