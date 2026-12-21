# Render worker

A long-running Node service that turns shot lists into video. It claims jobs from the `jobs` table with
`claim_job` (`SELECT … FOR UPDATE SKIP LOCKED`), so any number of workers can run at once and each job goes to
exactly one of them. A worker that dies mid-job is noticed after 3 minutes of silence and its job goes to another.

| Job (`jobs.type`, `payload.kind`) | What it does |
| --- | --- |
| `render` / `stills` | One half-size still per shot + contact sheets (the planner looks at them). |
| `render` / `shot` | One shot of one hook, into the clip cache (revision notes). |
| `render` / `draft` | 540 × 960. Every shot as its own clip, joined, with `mix_<hook>.wav`, for the hooks asked for. |
| `render` / `final` | The same at 1080 × 1920, or 1440 × 2560 (Pro). |
| `qa` | Scans the clips and the videos, redraws flagged shots by itself, joins again, reports what is left. |

Trigger.dev (`apps/web/trigger/pipeline.ts`) is what queues these and waits for them, so the whole run keeps going
when you close your laptop **as long as a worker is running somewhere**.

## Run one worker on your Mac

One-time setup:

1. Apply the migration `supabase/migrations/20261203120011_render_pipeline.sql` (or paste
   `supabase/paste-into-sql-editor.sql` into the Supabase SQL editor).
2. Make sure `.env.local` has the Supabase keys (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, …).
3. `brew install ffmpeg` (once). Chrome is downloaded by Remotion the first time a job runs.

Start it (leave the terminal open; the Mac must stay awake, e.g. `caffeinate -i pnpm worker`):

```sh
pnpm worker                       # one job at a time, half your cores for the browser tabs
pnpm worker --jobs 1 --concurrency 4
pnpm worker --style-kinds 3d      # only take 3D styles
pnpm worker --help
```

You will see `[render-worker …] ready: …`, then a line per job. Ctrl-C finishes up and hands the running job back
to the queue, so another worker (or this one, restarted) takes it straight away.

Flags and the matching environment variables (flags win):

| Flag | Env | Default |
| --- | --- | --- |
| `--jobs N` | `RENDER_JOBS` | 1 (each job has its own Chrome) |
| `--concurrency N` | `RENDER_CONCURRENCY` | half the CPU cores (browser tabs per clip) |
| `--style-kinds 2d,3d` | `RENDER_STYLE_KINDS` | `2d,3d` |
| `--gl angle\|swangle\|angle-egl\|egl` | `RENDER_GL` | `angle` (Mac) |
| `--exit-when-idle S` | `RENDER_EXIT_WHEN_IDLE_S` | 0 = never |
| `--worker-id name` | `RENDER_WORKER_ID` | hostname-pid |
| `--poll S` | `RENDER_POLL_S` | 3 |
| | `RENDER_CHROME_PATH` | Remotion's headless shell (set to your Google Chrome if that hangs, as it once did on this Mac) |
| | `RENDER_CACHE_DIR`, `RENDER_CACHE_GB` | temp folder, 20 GB |

## How a render works

1. **Plan the clips.** For each hook, `clipPlan` (in `packages/renderer/src/clips.ts`) splits the video into one
   clip per shot. Each clip's key is `sha256` of the shot JSON, its position in its part (camera side), the shots a
   `match` cut continues from, the whip into the next shot, the caption words on screen, the pack version
   (`RENDERER_VERSION` + style version) and the resolution. **Nothing in the key depends on the hook**, so a body
   shot has the same key under A–E and is drawn once.
2. **Draw the missing clips.** Cached clips (table `shot_clips` + file in the `renders` bucket, plus a local copy)
   are used as they are. Others are drawn with Remotion: per-frame timeout 120 s, a watchdog that only counts frames
   actually *rendered* (6 minutes without one = frozen), and on a freeze or a crash the browser is thrown away and
   the clip is tried again (3 tries). Each clip must come out with exactly the planned frame count and size.
3. **Join and mix.** `ffmpeg` joins a hook's clips by copying streams (and checks the frame count; if a join is
   off by a frame it encodes again), then puts `mix_<hook>.wav` on. No mix = a silent video, flagged.
4. **Check.** The `qa` job uses the rules of your own `glitch_scan.py` and `short_qa.py`. It scans every clip for
   black, white, flat, frozen (12 identical frames in a row) and tiled-texture frames, plus single or double glitch
   frames that differ from both neighbours, and checks the first three frames of each hook. It redraws flagged clips
   (dropping them from the cache, up to 2 rounds) and joins the affected videos again. Then it checks each video's
   loudness (−14 LUFS ± 3), true peak, silent gaps (0.3 s or more below −45 dB), the first 150 ms (the first word is
   on frame 0) and audio length against the picture.

Bump `RENDERER_VERSION` in `packages/renderer/src/version.ts` whenever you change how shots look; old clips are then
drawn again instead of reused.

## Sound library

The sound step picks from a library (tables `sfx_assets` and `music_tracks`, bucket `sound`). With no music in it the
step is skipped and videos come out silent, so fill it first. `sound-kit/kit.json` lists every sound and where it
comes from. Nothing in it needs a credit:

| `from` | What it is | Licence |
| --- | --- | --- |
| `earshot:<name>` | [earshot](https://github.com/Leonxlnx/earshot): makes the sound on your Mac | output is free to use |
| `sfxwright:<recipe>` | [sfxwright](https://github.com/m4bwav/sfxwright): synth sounds; also tidies and checks every file | MIT tool, output is yours |
| `openverse:<id>` | A real recording from Freesound, found through [Openverse](https://api.openverse.org/v1/) | CC0 only |

```sh
pnpm sound:tools                  # once: earshot, sfxwright and the listening model (about 2.5 GB)
pnpm sound:find "heavy door slam" # search Freesound for CC0 sounds; prints the id for kit.json
pnpm sound:kit                    # make every sound in kit.json, check it, write report.json (about 5 min)
pnpm sound:seed sfx   workers/render/.renders/sound-kit/sfx
pnpm sound:seed music workers/render/.renders/sound-kit/music
```

- `pnpm sound:kit` starts with an empty folder. `pnpm sound:kit <id> <id>` makes only those sounds and keeps the rest.
- Openverse allows 10 searches a day without a key. A free key (`OPENVERSE_CLIENT_ID` and `OPENVERSE_CLIENT_SECRET` in
  `.env.local`) raises that to 10,000 requests a day. The client (`packages/ai/src/clients/openverse.ts`) refuses anything that is not Freesound
  and CC0. The files are Freesound's 128 kbps previews; the originals need a Freesound login.
- For a Freesound recording in `kit.json`, `dur` cuts it to that many seconds with a fade, and `mono` uses one channel
  (for recordings that go thin on a phone speaker). Skip uploads that are clearly someone else's work, such as a film
  studio's logo sound: a CC0 label from the wrong person is worth nothing.
- The mixer lines up the loudest moment of an effect with its `at`, keeps the stereo of music and effects, and masters
  every variant to −14 LUFS with the true peak under −1 dBTP.

## Docker

```sh
# CPU (2D styles; 3D works but is slow, Chrome draws it in software)
docker build -f workers/render/Dockerfile -t lore-render .
docker run --rm --env-file .env.local lore-render --jobs 1

# GPU (3D styles). Needs an NVIDIA GPU and the NVIDIA Container Toolkit.
docker build -f workers/render/Dockerfile.gpu -t lore-render-gpu .
docker run --rm --gpus all --env-file .env.local lore-render-gpu --jobs 1
```

Build from the repository root. Mount a volume on `/cache` to keep the clip copies between runs.

## Modal (for later)

`deploy/modal/render_worker.py` starts CPU workers for 2D jobs and L4 GPU workers for 3D jobs when jobs are queued,
and they exit when idle. Setup and the caveat that it has not been run against a live Modal account are at the top
of that file.

## Tests

`pnpm --filter @lore/worker-render test`. The render tests use ffmpeg to fake the browser, so they run anywhere with
ffmpeg. A real Remotion render (slow, downloads Chrome once) runs with
`RENDER_SMOKE=1 pnpm --filter @lore/worker-render test remotion.smoke`.
