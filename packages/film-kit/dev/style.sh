#!/bin/bash
# Try a style out: bash packages/film-kit/dev/style.sh <style> <job line ...>
#   style.sh watercolor stills 10,40,80 0.5      style.sh watercolor clip 0-89 0.6667
# Puts the kit, the style and its sample film into ~/.lore-films/_styles/<style> and runs one render job there.
set -e
KIT="$(cd "$(dirname "$0")/.." && pwd)"; S="$1"; shift
ROOT="$HOME/.lore-films"; W="$ROOT/_styles/$S"
mkdir -p "$W/src" "$W/lookdev/jobs" "$W/lookdev/done" "$W/lookdev/out" "$W/audio"
rsync -a --delete --exclude films --exclude look "$KIT/film/src/" "$W/src/"
rsync -a --delete --exclude LOOK.md --exclude CHEATSHEET.md --exclude sample "$KIT/looks/$S/" "$W/src/look/"
rsync -a "$KIT/film/scripts" "$KIT/film/public" "$KIT/film/package.json" "$KIT/film/tsconfig.json" "$KIT/film/remotion.config.ts" "$W/"
mkdir -p "$W/src/films/film"; rsync -a "$KIT/film/src/films/index.ts" "$W/src/films/"
SAMPLE="$KIT/looks/$S/sample"; [ -d "$SAMPLE" ] || SAMPLE="$KIT/film/src/films/film"
rsync -a --delete "$SAMPLE/" "$W/src/films/film/"
# the 3D sample takes its words from a recording: here it gets made-up ones
[ -f "$W/src/films/film/words.json" ] || node -e 'console.log(JSON.stringify(Array.from({length:24},(_,i)=>({w:"word",s:i*0.4,e:i*0.4+0.35,p:i%6==5?".":""}))))' > "$W/src/films/film/words.json"
# a flat style has no use for the 3D engine
if [ -d "$KIT/looks/$S/sample" ] && ! grep -q "engine/" -r "$W/src/look" "$W/src/films/film"; then rm -rf "$W/src/engine"; fi
[ -d "$W/node_modules" ] || cp -c -R "$(ls -d "$ROOT"/_tools/node-*/node_modules | tail -1)" "$W/node_modules"
cd "$W"
node node_modules/typescript/bin/tsc --noEmit || exit 1
[ "$1" = check ] && exit 0
if ! { [ -f worker.pid ] && kill -0 "$(cat worker.pid)" 2>/dev/null; }; then
  WORKER_IDLE_EXIT=600 nohup node scripts/worker.mjs > worker.log 2>&1 & echo $! > worker.pid
fi
ID="$1$(date +%H%M%S)"; bash scripts/job.sh "$ID" "$@" | grep -v "^bundled\|^still" ; echo "$W/lookdev/out/$ID"
