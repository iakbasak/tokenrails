# Benchmark scripts

For `../PROTOCOL.md`. Not part of the app, and not copied into the run folders.

1. `setup.sh <tokenrails repo> <out>`: makes A1..A5 (no Tokenrails) and B1..B5 (Tokenrails from a tarball of the repo), each a git repo with one commit.
2. `run.sh <out>`: runs the task once per folder, A1, B1, A2, B2, …, and commits what the agent wrote. Needs `claude` and `node` on PATH.
3. `npm install`, then `node score.mjs <out> <tokenrails>/dist/cli.js`: Primer's stylelint rules, `tokenrails check`, build, cost and two screenshots per run, into `<out>/scores.json` and `<out>/_shots`. Needs Playwright with Chromium (`NODE_PATH` may point at a global install).
4. `node blind.mjs <out>`: the screenshots under random names for blind scoring, with the key in a separate file.
