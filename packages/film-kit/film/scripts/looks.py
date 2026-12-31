# Full-size frames to judge by, two side by side in one picture:
#   python scripts/looks.py               -> two moments of every shot in shots.json (at a third, and near the end)
#   python scripts/looks.py 12.5 14       -> those seconds of out/draft.mp4
# Writes lookdev/out/look_1.jpg, look_2.jpg ... and says what is on each.
import glob, json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw
FILM, OUT, PER = "out/draft.mp4", "lookdev/out", 2
if not os.path.exists(FILM): sys.exit("there is no out/draft.mp4 yet: send a draft job first")
if len(sys.argv) > 1: want = [(float(a), "") for a in sys.argv[1:]]
else: want = [(s["start"] + k * (s["end"] - s["start"]), s["id"]) for s in json.load(open("shots.json")) for k in (0.33, 0.85)]
os.makedirs(OUT, exist_ok=True)
for f in glob.glob(f"{OUT}/look_*.jpg"): os.remove(f)
with tempfile.TemporaryDirectory(dir="tmp") as tmp:
    for n in range(0, len(want), PER):
        page = []
        for k, (t, name) in enumerate(want[n:n + PER]):
            f = f"{tmp}/{n + k}.jpg"
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.3f}", "-i", FILM, "-frames:v", "1", "-q:v", "2", f], check=True)
            if not os.path.exists(f): sys.exit(f"{t:.1f} s is past the end of the film")
            im = Image.open(f).convert("RGB"); ImageDraw.Draw(im).text((8, 6), f"{t:.1f}s {name}", fill="yellow", stroke_width=2, stroke_fill="black"); page.append(im)
        sheet = Image.new("RGB", (sum(i.width for i in page), page[0].height)); x = 0
        for i in page: sheet.paste(i, (x, 0)); x += i.width
        out = f"{OUT}/look_{n // PER + 1}.jpg"; sheet.save(out, quality=88); print(out, "|", ", ".join(f"{t:.1f}s {name}" for t, name in want[n:n + PER]))
