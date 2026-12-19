#!/usr/bin/env bash
# Runs the task once in each folder, alternating arms (A1, B1, A2, B2, ...), and commits what the agent wrote.
# Usage: bench/run.sh <output folder of setup.sh>
set -uo pipefail
OUT=$(cd "$1" && pwd)
for i in 1 2 3 4 5; do
  for arm in A B; do
    cd "$OUT/$arm$i"
    [ -s run.json ] && { echo "$arm$i already ran"; continue; }
    echo "$(date '+%H:%M:%S') $arm$i"
    claude -p "$(cat TASK.md)" --model sonnet --output-format json \
      --allowedTools "Read" "Edit" "Write" "Glob" "Grep" "Bash(tokenrails:*)" "Bash(npx tokenrails:*)" > run.json 2> run.err
    echo "  exit $? $(node -p "const r=require('./run.json'); '\$'+r.total_cost_usd.toFixed(2)+' '+r.num_turns+' turns'" 2>/dev/null)"
    git add -A && git commit -qm "Run $arm$i" || true
  done
done
