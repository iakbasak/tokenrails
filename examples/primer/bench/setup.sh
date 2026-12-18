#!/usr/bin/env bash
# Makes the ten run folders of PROTOCOL.md: A1..A5 without Tokenrails, B1..B5 with it, each a git repo with one commit.
# Usage: bench/setup.sh <tokenrails repo at the protocol commit> <empty output folder>
set -euo pipefail
REPO=$(cd "$1" && pwd)
mkdir -p "$2" && OUT=$(cd "$2" && pwd)

(cd "$REPO" && npm ci --no-audit --no-fund && npm run build && mkdir -p "$OUT/_pkg" && npm pack --pack-destination "$OUT/_pkg")
TARBALL=$(ls "$OUT"/_pkg/tokenrails-*.tgz)

for i in 1 2 3 4 5; do
  for arm in A B; do
    dir="$OUT/$arm$i"
    mkdir -p "$dir"
    (cd "$REPO/examples/primer" && git ls-files --others --cached --exclude-standard . | grep -vE '^(bench/|results/|PROTOCOL.md|README.md)' | while read -r f; do mkdir -p "$dir/$(dirname "$f")" && cp "$f" "$dir/$f"; done)
    cd "$dir"
    printf 'node_modules\ndist\nrun.json\n' > .gitignore
    npm install --no-audit --no-fund
    if [ "$arm" = A ]; then
      rm -f .tokenrails.json design/components.json
    else
      npm install --no-audit --no-fund --save-dev "$TARBALL"
      npx tokenrails init
      npx tokenrails check
    fi
    git init -q && git add -A && git commit -qm "Before the run"
  done
done
echo "Ready: $(ls -d "$OUT"/[AB]?)"
