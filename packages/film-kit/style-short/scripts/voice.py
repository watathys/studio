# The narration: one approved recording, made tight. No new words are ever spoken here.
#   python scripts/voice.py [tempo=1.12] [beats]      beats: "12:0.4,31:0.35" = seconds to keep before word 12, 31 ...
# Joins voice/takes/hook.wav and body.wav, levels each sentence, speeds it up (the pitch stays), and caps every pause.
# Writes voice/voice.wav, src/films/film/words.json ([{w,s,e,p}]) and voice/index.txt (every word with its number and time).
import json, os, re, subprocess, sys, wave
import numpy as np
SR = 48000
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
TEMPO = float(sys.argv[1]) if len(sys.argv) > 1 else 1.12
BEATS = {int(k): float(v) for k, v in (p.split(":") for p in sys.argv[2].split(","))} if len(sys.argv) > 2 and sys.argv[2] else {}
CAP, SENTENCE, HOOK_END = 0.12, 0.24, 0.34  # the longest pause inside a sentence, after one, and after the hook (s)
if not 0.9 <= TEMPO <= 1.3: sys.exit("tempo must be 0.9 to 1.3")

def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
def write(path, x):
    with wave.open(path, "wb") as o:
        o.setnchannels(1); o.setsampwidth(2); o.setframerate(SR)
        o.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
def token(w):
    m = re.match(r"^(.*?)([.,?!:;…]*)$", re.sub(r'["“”]', "", w["w"]))
    return {"w": m.group(1), "p": m.group(2), "s": float(w["s"]), "e": float(w["e"])}

hook, body = read("voice/takes/hook.wav"), read("voice/takes/body.wav")
gap = np.zeros(int(0.5 * SR)); shift = (len(hook) + len(gap)) / SR
H = [token(w) for w in json.load(open("voice/takes/hook.json"))]
B = [token(w) for w in json.load(open("voice/takes/body.json"))]
T = []
for q in H + [{**w, "s": w["s"] + shift, "e": w["e"] + shift} for w in B]:
    if q["w"]: T.append(q)
    elif T: T[-1]["p"] += q["p"]          # a dash or dots standing alone belong to the word before
hook_words = sum(1 for q in H if q["w"])
x = np.concatenate([hook, gap, body])
for k, q in enumerate(T):                  # a word needs a length, or it is silenced below
    if q["e"] - q["s"] < 0.05: q["e"] = min(q["s"] + 0.08, T[k + 1]["s"] if k + 1 < len(T) else q["s"] + 0.08)

# every sentence as loud as the others
sentences, cur = [], []
for q in T:
    cur.append(q)
    if q["p"][-1:] in tuple(".?!…"): sentences.append(cur); cur = []
if cur: sentences.append(cur)
rms = lambda a, b: 20 * np.log10(np.sqrt((x[int(a * SR):max(int(b * SR), int(a * SR) + 1)] ** 2).mean()) + 1e-9)
levels = [rms(s[0]["s"], s[-1]["e"]) for s in sentences]; mid = float(np.median(levels))
at, gain = [], []
for s, v in zip(sentences, levels):
    d = float(np.clip(mid - v, -4, 6)); at += [s[0]["s"] * SR, s[-1]["e"] * SR]; gain += [d, d]
x = x * 10 ** (np.interp(np.arange(len(x)), at, gain) / 20)
os.makedirs("tmp", exist_ok=True); write("tmp/level.wav", x)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", "tmp/level.wav", "-af", f"atempo={TEMPO}", "-ar", str(SR), "-ac", "1", "tmp/fast.wav"], check=True)
f = read("tmp/fast.wav"); T = [{**q, "s": q["s"] / TEMPO, "e": q["e"] / TEMPO} for q in T]

# Pauses are cut where the sound is really quiet, never into a word's tail.
h = SR // 100; n = len(f) // h
db = 20 * np.log10(np.sqrt((f[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-9)
quiet = db < max(-52.0, float(np.percentile(db, 5)) + 4)
def longest(a, b):
    best, start = (0, 0), None
    for t in range(max(0, int(a * 100)), min(n, int(b * 100)) + 1):
        q = t < min(n, int(b * 100)) and quiet[t]
        if q and start is None: start = t
        if not q and start is not None:
            if t - start > best[1] - best[0]: best = (start, t)
            start = None
    return best[0] / 100, best[1] / 100
first = next((t for t in range(n - 3) if (db[t:t + 3] > -40).all()), 0) / 100
cuts = [(0.0, max(0.0, first - 0.02))]
for k in range(1, len(T)):
    a, b = longest(T[k - 1]["e"] - 0.03, T[k]["s"] + 0.08)
    cap = HOOK_END if k == hook_words else SENTENCE if T[k - 1]["p"][-1:] in tuple(".?!…") else CAP
    keep = BEATS.get(k, cap)
    if b - a > keep: cuts.append((a + keep * 0.55, b - keep * 0.45))
fade = int(0.005 * SR); pieces, pos = [], 0
for a, b in cuts + [(len(f) / SR, len(f) / SR)]:
    p = f[pos:int(a * SR)].copy(); pos = int(b * SR)
    if len(p) > 2 * fade: p[:fade] *= np.linspace(0, 1, fade); p[-fade:] *= np.linspace(1, 0, fade)
    pieces.append(p)
y = np.concatenate(pieces)
remap = lambda t: round(max(0.0, t - sum(min(max(t - a, 0), b - a) for a, b in cuts)), 3)
W = [{"w": q["w"], "s": remap(q["s"]), "e": remap(q["e"]), "p": q["p"]} for q in T]
y = y[:int((W[-1]["e"] + 0.2) * SR)]
write("voice/voice.wav", y)
json.dump(W, open("src/films/film/words.json", "w"), ensure_ascii=False, indent=0)
lines = [f"{i:3d}  {w['s']:6.2f}  {w['w']}{w['p']}" + ("     <- the hook ends here" if i == hook_words - 1 else "") for i, w in enumerate(W)]
open("voice/index.txt", "w").write("\n".join(lines) + "\n")
print(f"{len(W)} words, {len(y) / SR:.2f} s, {len(W) / (len(y) / SR):.2f} words a second; hook words 0-{hook_words - 1}")
