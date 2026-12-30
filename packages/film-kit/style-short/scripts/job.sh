#!/bin/bash
# Runs one render job and waits for it: bash scripts/job.sh <id> stills 30,90,150 0.5
# Prints the job's log. Use a new id every time.
set -e
id="$1"; shift
rm -f "lookdev/done/$id.log"
printf '%s\n' "$*" > "lookdev/jobs/$id.tmp"
mv "lookdev/jobs/$id.tmp" "lookdev/jobs/$id.job"
for _ in $(seq 1 580); do
  if [ -f "lookdev/done/$id.log" ]; then
    tail -30 "lookdev/done/$id.log"
    tail -1 "lookdev/done/$id.log" | grep -q '^OK' && exit 0 || exit 1
  fi
  sleep 1
done
echo "still running after 9.5 minutes: wait for lookdev/done/$id.log"
