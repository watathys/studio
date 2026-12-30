# Contact sheets of a stills job, or of a film:
#   python scripts/sheet.py <job id> [cols=5] [per sheet=15]     -> lookdev/out/sheet_<job id>_1.jpg, _2.jpg ...
#   python scripts/sheet.py out/draft.mp4                        -> one frame from the middle of every shot in shots.json
import glob, json, os, re, subprocess, sys
from PIL import Image, ImageDraw
what = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 5; per = int(sys.argv[3]) if len(sys.argv) > 3 else 15
W, H = 360, 640
if what.endswith(".mp4"):
    name = "film"; items = []
    for i, s in enumerate(json.load(open("shots.json"))):
        f = f"tmp/sheet_{i:03d}.jpg"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str((s["start"] + s["end"]) / 2), "-i", what, "-frames:v", "1", f], check=True)
        items.append((f, f"{s['start']:.1f}s {s['id']}"))
else:
    name = what
    items = sorted(((f, re.findall(r"_(\d+)\.jpg$", f)[0]) for f in glob.glob(f"lookdev/out/{what}_*.jpg")), key=lambda q: int(q[1]))
if not items: sys.exit(f"nothing found for {what}")
for n in range(0, len(items), per):
    page = items[n:n + per]; rows = (len(page) + cols - 1) // cols
    sheet = Image.new("RGB", (W * cols, H * rows)); d = ImageDraw.Draw(sheet)
    for i, (f, label) in enumerate(page):
        x, y = i % cols * W, i // cols * H
        sheet.paste(Image.open(f).convert("RGB").resize((W, H)), (x, y)); d.rectangle((x, y, x + 8 + 7 * len(label), y + 16), fill="black"); d.text((x + 4, y + 2), label, fill="yellow")
    out = f"lookdev/out/sheet_{name}_{n // per + 1}.jpg"; os.makedirs("lookdev/out", exist_ok=True); sheet.save(out, quality=86); print(out)
