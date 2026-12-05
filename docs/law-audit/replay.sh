#!/bin/bash
# Law fix: replay the engine ($0, saved answers only) on a throwaway copy of a data folder.
#   bash docs/law-audit/replay.sh <source data dir> <new work dir>
# Every entry is a symlink to the real data except findings.jsonl and bench-predictions.jsonl, which are copies,
# so the real data is never written. The new findings land in <work dir>/data/findings.jsonl.
set -euo pipefail
src="$1"; work="$2"
if [ -e "$work" ]; then echo "work dir exists: $work (use a new one)"; exit 1; fi
mkdir -p "$work/data"
for e in "$src"/*; do
  n=$(basename "$e")
  case "$n" in
    findings.jsonl|bench-predictions.jsonl) cp "$e" "$work/data/$n" ;;
    *) ln -s "$e" "$work/data/$n" ;;
  esac
done
npx tsx scripts/run-engine.ts --data-dir "$work/data" --mode replay
