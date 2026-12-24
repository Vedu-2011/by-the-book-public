#!/bin/bash
# Mobile Lighthouse (default form factor) on a list of paths; prints one score line per page. $0, no AI.
# Usage: bash tools/site-qa/lighthouse.sh <base url> <out dir> /path1 /path2 ...
base=$1; out=$2; shift 2
mkdir -p "$out"
status=0
for p in "$@"; do
  name=$(echo "$p" | tr '/' '_'); [ "$name" = "_" ] && name=_home
  report="$out/$name.json"
  rm -f "$report" # never read an older run's scores
  if ! npx -y lighthouse@12 "$base$p" --quiet --chrome-flags="--headless=new" --output=json --output-path="$report" \
    --only-categories=performance,accessibility,best-practices,seo >/dev/null 2>&1 || [ ! -s "$report" ]; then
    echo "$p  LIGHTHOUSE FAILED"; status=1; continue
  fi
  node -e 'const r=require(require("path").resolve(process.argv[1]));const c=r.categories;console.log(process.argv[2].padEnd(30),["performance","accessibility","best-practices","seo"].map(k=>k.slice(0,4)+" "+Math.round(c[k].score*100)).join("  "))' "$report" "$p" || status=1
done
exit $status
