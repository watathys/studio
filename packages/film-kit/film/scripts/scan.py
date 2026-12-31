# Finds bad frames and bad sound in a finished film:  python scripts/scan.py out/draft.mp4 [--json]
# First it plants known faults in a copy of the picture; if it cannot see those, it says so instead of saying "clean".
import json, re, subprocess, sys
import numpy as np
W, H, FPS = 270, 480, 30
video = sys.argv[1]
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True, check=True).stdout
v = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32).copy()

def glitch(v):  # one or two frames unlike both neighbours, while the neighbours are alike and calm (a style's own scene change is wild before and after)
    out, d = set(), np.abs(np.diff(v, axis=0)).mean((1, 2))
    for k in (1, 2):
        for i in range(1, len(v) - k):
            a, b = np.abs(v[i] - v[i - 1]).mean(), np.abs(v[i + k - 1] - v[i + k]).mean()
            around = max(d[i - 2] if i > 1 else 0, d[i + k] if i + k < len(d) else 0)
            if min(a, b) > 8 and around < 0.6 * min(a, b) and np.abs(v[i - 1] - v[i + k]).mean() < 0.6 * min(a, b): out |= set(range(i, i + k))
    return sorted(out)
def tiled(v):   # the picture repeated inside itself
    out = set()
    for i, f in enumerate(v):
        for ax, n in ((0, H), (1, W)):
            for q in (2, 3, 4, 6):
                s = n // q; a = np.take(f, range(n - 2 * s, n - s), ax); b = np.take(f, range(n - s, n), ax)
                if a.std() > 12 and np.corrcoef(a.ravel(), b.ravel())[0, 1] > 0.93: out.add(i)
    return sorted(out)
def flat(v, longest=24):  # black, white or empty. A light that goes down and comes up again, without a jump and in under a second, is a scene change
    empty, out, i = [f.std() < 4 for f in v], [], 0
    while i < len(v):
        j = i
        while j < len(v) and empty[j]: j += 1
        jump = max((np.abs(v[a] - v[a - 1]).mean() for a in (i, j) if 0 < a < len(v)), default=99) if j > i else 0
        if j - i > longest or jump > 12: out += range(i, j)
        i = max(j, i + 1)
    return out
def frozen(v, run=45):  # 1.5 s without anything moving
    out, start = [], 0
    d = np.abs(np.diff(v, axis=0)).mean((1, 2))
    for i in range(len(d) + 1):
        if i < len(d) and d[i] < 0.02: continue
        if i - start >= run: out.append([start, i])
        start = i + 1
    return out

n = len(v)
if n < 90: sys.exit(f"only {n} frames")
i = n // 3
# a wrong frame only shows between two frames that are alike: plant it in such a place, never on a cut, nearest to two thirds in
calm = np.abs(np.diff(v, axis=0)).mean((1, 2)) < 5
alike = [k for k in range(2, n - 21) if calm[k - 2:k + 2].all() and np.abs(v[k - 1] - v[k + 1]).mean() < 8 and np.abs(255 - 2 * v[k - 1]).mean() > 16]
j = min(alike, key=lambda k: abs(k - 2 * n // 3), default=2 * n // 3)
t = v.copy(); half = v[i, ::2]; t[i] = np.concatenate([half, half])[:H]; t[j] = 255 - v[j - 1]; t[j + 20] = 0 if v[j + 20].mean() > 127 else 255
works = i in tiled(t[i:i + 1].repeat(1, 0)) or 0 in tiled(t[i:i + 1])
works = works and j in glitch(t) and (j + 20) in flat(t)

loud = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", video, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
lufs = [float(x) for x in re.findall(r"\bI:\s+(-?[\d.]+) LUFS", loud)]; peak = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", loud)
found = {"frames": n, "seconds": round(n / FPS, 2), "scan_works": bool(works), "glitch": glitch(v), "tiled": tiled(v), "flat": flat(v), "frozen": frozen(v),
         "lufs": lufs[-1] if lufs else None, "peak_db": float(peak[-1]) if peak else None}
problems = [f"{k} at frames {str(found[k])[:160]}" for k in ("glitch", "tiled", "flat", "frozen") if found[k]]
if not works: problems.append("the scan could not see its own planted faults, so it proves nothing")
if found["lufs"] is None: problems.append("there is no sound")
elif not -19 <= found["lufs"] <= -11: problems.append(f"the loudness is {found['lufs']} LUFS (aim for -15)")
if found["peak_db"] is not None and found["peak_db"] > 0: problems.append(f"the sound peaks at {found['peak_db']} dB and will crackle (keep audio/mix.wav under -1 dB, and lower whatever is sharp and loud)")
found["problems"] = problems
print(json.dumps(found) if "--json" in sys.argv else "\n".join([f"{n} frames, {found['seconds']} s, {found['lufs']} LUFS, peak {found['peak_db']} dB"] + (problems or ["clean"])))
