#!/usr/bin/env bash
# Make the clean public copy of this repo (github.com/Vedu-2011/by-the-book-public: snapshots, no private history).
#   bash scripts/public-copy.sh <git ref> <empty output folder>     → copy + clean + scan
#   bash scripts/public-copy.sh --scan <folder>                     → scan only (e.g. a fresh clone of the public repo)
# It never pushes and never commits. Exit 1 = a scan found something: do NOT publish.
# The scan prints file names, counts and email domains only, never a full email or phone number.
set -euo pipefail

text_files() {
  find . -type f -not -path './node_modules/*' -not -path './.next/*' -not -path './.git/*' -print0 \
    | xargs -0 grep -Il --null '' 2>/dev/null || true
}

# Files the scan cannot read would be skipped silently, so any unreadable file fails the scan.
unreadable_files() {
  find . -not -path './node_modules/*' -not -path './.next/*' -not -path './.git/*' \( -type f -o -type d \) -print0 \
    | xargs -0 perl -e 'for (@ARGV) { print "$_\n" unless -r $_ && (! -d $_ || -x $_) }'
}

scan() {
  local hits=0
  cd "$1"
  local bad
  bad=$(unreadable_files)
  if [ -n "$bad" ]; then echo "SCAN INCOMPLETE: cannot read:"; printf '%s\n' "$bad"; return 1; fi

  local emails
  emails=$(text_files | xargs -0 grep -IhoE '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}' 2>/dev/null \
    | grep -viE '@([a-z0-9-]+\.)*(example\.(com|org|net)|example|test|invalid|localhost)$' | sort -u || true)
  if [ -n "$emails" ]; then
    echo "SCAN emails outside reserved example domains: $(printf '%s\n' "$emails" | wc -l | tr -d ' '), by domain:"
    printf '%s\n' "$emails" | sed -E 's/^[^@]*@//' | sort | uniq -c
    hits=1
  fi

  # Any common US format: (212) 555-0123, (212)555-0123, 212.555.0123, 2125550123. Area code or exchange 555 = fake.
  local phones
  # Not counted: digits right after . _ : / (file ids), mixed separators like 341.6916308 (decimals), and the PRNG/hash constants 2^31-1, 2^32, FNV-1a.
  phones=$(text_files | xargs -0 perl -ne 'while (/(?<![0-9A-Za-z._:\/])(\()?([2-9][0-9]{2})(?(1)\))([-. ]?)([2-9][0-9]{2})([-. ]?)([0-9]{4})(?![0-9A-Za-z])/g) { next if $2 eq "555" || $4 eq "555" || $& =~ /^(2147483647|4294967296|2166136261)$/; next if !defined $1 && $3 ne $5; print "$ARGV\n" }' \
    | sort | uniq -c || true)
  if [ -n "$phones" ]; then echo "SCAN phones outside 555 (count, file):"; printf '%s\n' "$phones"; hits=1; fi

  local keys
  keys=$(text_files | xargs -0 grep -IlE 'sk-ant-[A-Za-z0-9_-]{10,}|sk-(proj-)?[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|xox[abpr]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY' 2>/dev/null || true)
  if [ -n "$keys" ]; then echo "SCAN key-like strings in:"; printf '%s\n' "$keys"; hits=1; fi

  # A secret variable (KV_REST_API_TOKEN, ANTHROPIC_API_KEY, …) given a literal value instead of process.env / a placeholder.
  local assigned
  assigned=$(text_files | xargs -0 perl -ne 'if (/\b[A-Z0-9_]*(?:TOKEN|SECRET|API_KEY|APIKEY|PASSWORD|PRIVATE_KEY)[A-Z0-9_]*["\x27]?\s*[:=]\s*["\x27`]?([A-Za-z0-9_\-\/+=.:]{16,})/) { my $v = $1; print "$ARGV\n" unless $v =~ /^(process\.env|https?:\/\/[a-z0-9-]+\.example|your|xxx|changeme|placeholder|example)/i }' | sort -u || true)
  if [ -n "$assigned" ]; then echo "SCAN secret variables with a literal value in:"; printf '%s\n' "$assigned"; hits=1; fi

  # Compressed handbook text (lib/ask/slim/*.json.br) is binary, so the checks above skip it: it can hold office phone
  # numbers and staff names. None may be in the public copy (step 0 below leaves the folder out).
  local packed
  packed=$(find . \( -name '*.br' -o -path './lib/ask/slim' \) -not -path './node_modules/*' -not -path './.git/*' | sort || true)
  if [ -n "$packed" ]; then
    echo "SCAN compressed handbook text the scan cannot read: $(printf '%s\n' "$packed" | wc -l | tr -d ' ') paths, first 5:"
    sed -n 1,5p <<<"$packed"
    hits=1
  fi

  local envs
  envs=$(find . -name '.env*' -not -name '.env.example' -not -path './node_modules/*' || true)
  if [ -n "$envs" ]; then echo "SCAN .env files:"; printf '%s\n' "$envs"; hits=1; fi

  local homes
  homes=$(text_files | xargs -0 grep -IlE '/Users/[A-Za-z0-9._-]+' 2>/dev/null || true)
  if [ -n "$homes" ]; then echo "SCAN /Users/ paths in:"; printf '%s\n' "$homes"; hits=1; fi

  if [ "$hits" = 0 ]; then echo "SCAN: 0 emails, 0 non-555 phones, 0 keys, 0 secret assignments, 0 .env, 0 /Users/ paths, 0 compressed handbook files"; fi
  return "$hits"
}

if [ "${1:-}" = "--scan" ]; then scan "${2:?folder}"; exit $?; fi

ref="${1:?usage: public-copy.sh <git ref> <empty output folder>}"
out="${2:?usage: public-copy.sh <git ref> <empty output folder>}"
repo=$(git rev-parse --show-toplevel)
mkdir -p "$out"
out=$(cd "$out" && pwd)
[ -z "$(ls -A "$out")" ] || { echo "output folder is not empty: $out" >&2; exit 2; }
git -C "$repo" archive "$ref" | tar -x -C "$out"
cd "$out"

# 0. The saved handbook text behind "Ask your handbook" (lib/ask/slim) holds office phone numbers and staff names from
#    whole handbooks. It stays on the live site only. Without it a public clone still builds and passes its tests; the
#    Ask page just answers "no text". Rebuild it with lib/ask/build-corpus.ts + build-slim.ts if you have the data.
rm -rf lib/ask/slim

# 1. The scheduled workflows check out `next`, which only the private repo has.
rm -f .github/workflows/nightly-recheck.yml .github/workflows/law-watch.yml

# 2. Home paths: the data folder → "data" in code, <DATA_DIR> in docs; any other home path → ~/.
grep -rIlE '/Users/[A-Za-z0-9._-]+/' . --exclude-dir=node_modules --exclude-dir=.git | while IFS= read -r f; do
  case "$f" in
    *.md) perl -pi -e 's#/Users/[A-Za-z0-9._-]+/Hackathons/GenHacks/data#<DATA_DIR>#g; s#/Users/[A-Za-z0-9._-]+/#~/#g' "$f" ;;
    *)    perl -pi -e 's#/Users/[A-Za-z0-9._-]+/Hackathons/GenHacks/data#data#g; s#/Users/[A-Za-z0-9._-]+/#~/#g' "$f" ;;
  esac
done || true

# 3. Real office numbers in the West Virginia parser test → fake 555 numbers (same order every time).
wv=tests/pipeline/states/wv/parse.test.ts
if [ -f "$wv" ]; then
  perl -0pi -e 'my @fake = ("304-555-0130","304-555-0131","304-555-0140","304-555-0141","304-555-0150","304-555-0151"); my %map; my $i = 0;
    s{(?<![0-9])(\(?[2-9][0-9]{2}\)?[-. ][2-9][0-9]{2}[-. ][0-9]{4})(?![0-9])}{ my $n = $1; $n =~ /[-. )]555[-. ]/ ? $n : ($map{$n} //= ($fake[$i++] // die "too many numbers")) }ge' "$wv"
fi

# 4. Test emails on real domains → reserved example domains.
[ -f tests/ui/logic-ui.test.ts ] && perl -pi -e 's/office\@school\.org/office\@school.example/g' tests/ui/logic-ui.test.ts
[ -f tests/ui/report.test.ts ] && perl -pi -e 's/"a\@b\.co"/"a\@example.org"/g' tests/ui/report.test.ts
[ -f tests/pipeline/soppa/safe-fetch.test.ts ] && perl -pi -e 's/mailto:x\@y\.org/mailto:x\@example.org/g' tests/pipeline/soppa/safe-fetch.test.ts

# 5. Two lines under the README title: the live site, and why this copy has few commits.
if [ -f README.md ]; then
  log=""
  [ -f docs/BUILD-LOG.md ] && log=" Day-by-day build log: [docs/BUILD-LOG.md](docs/BUILD-LOG.md)."
  LOG="$log" perl -0pi -e 's/\A(# [^\n]*\n)/$1\nLive site: https:\/\/getbythebook.vercel.app\n\nBuilt from Nov 25, 2026; this public copy is updated in snapshots, so it has only a few commits.$ENV{LOG}\n/' README.md
fi

# 6. A file that .gitignore hides would be left out by `git add -A` in the public repo, and a fresh clone would break.
tmpgit=$(mktemp -d)
git init -q --bare "$tmpgit/g"
skipped=$(git --git-dir="$tmpgit/g" --work-tree="$out" ls-files --others --ignored --exclude-standard)
rm -rf "$tmpgit"
if [ -n "$skipped" ]; then
  echo "IGNORED: .gitignore would keep these copied files out of the public repo:" >&2
  printf '%s\n' "$skipped" >&2
  exit 1
fi

scan "$out"
