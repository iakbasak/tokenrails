# Tokenrails 0.7.0 with Claude Sonnet, on Windows

`examples/large` (119 tokens, 36 components), the Media page task from `TASK.md`. Five runs without Tokenrails and five with it (`init --autopilot`), Claude Sonnet 5.5 in Claude Code 2.1.352, headless (`claude -p`), Windows 11, run in pairs at the same time. Every run started from a fresh copy and finished the page. Both arms are scored with the same `.tokenrails.json`.

|                                     | Without Tokenrails | With Tokenrails |
| ----------------------------------- | ------------------ | --------------- |
| Runs with off-system findings       | 5 of 5             | 0 of 5          |
| Findings per run, mean (range)      | 7 (4–9)            | 0               |
| Cost per page, mean (median)        | $0.63 ($0.67)      | $0.57 ($0.61)   |
| Total tokens, mean (median)         | 967k (905k)        | 1,157k (1,150k) |
| Output tokens, mean                 | 22k                | 18k             |
| Component sources opened, mean      | 15                 | 11.6            |
| Turns, mean · minutes, mean         | 39.6 · 2.8         | 38.8 · 2.8      |

Without Tokenrails, every run hand-wrote an `<input>` where the system has `Input` (four runs also a `<button>` or a look-alike of `Link`), and used raw sizes such as `240px`, `400px` and `4ch`. One run added a `Dropzone` component without registering it. With Tokenrails every run was clean; one run added `Dropzone` to `design/components.json` with a guideline, as autopilot asks. No run loosened `.tokenrails.json`.

With Tokenrails the runs read more tokens in total (mostly cached input: the brief and hook feedback) but wrote fewer, so they came out about 10% cheaper. Five runs per arm is a small sample: read it as "no more expensive", as with Opus.

Run headless as described in [README.md](README.md#running-the-task-headless), and scored with `npx tokenrails check` on each finished copy.

## Found on Windows while running this

1. **Fixed in 0.7.0:** `exclude`, `tokens` and `css` paths matched nothing on Windows (backslashes), so the compiled token CSS gave 103 false findings.
2. **Fixed on main (#27), not yet on npm:** Claude Code runs commands with its PowerShell tool on Windows, but `init` only allowed `Bash(npx tokenrails:*)`, so the agent's `npx tokenrails brief` was refused. Verified here: with `init`'s settings alone, the agent ran `brief` through PowerShell with no denial. (The benchmark runs allowed both tools, in both arms.)
3. **Fixed on main (#27), not yet on npm:** without Git Bash, the plugin's old `hooks/check.sh` could not run. The new `hooks/check.mjs`, started with `node`, works here with `--plugin-dir`: the hook returned exit 2 with the findings, both with a project install and through the `npx` fallback.
4. **Fixed (#28):** the symlink test failed with EPERM on a normal Windows machine, since a directory symlink needs admin rights or Developer Mode (GitHub's Windows runner is admin, so CI passed). It now makes a junction.
5. **Note for headless benchmarks:** `permissions.allow` in `.claude/settings.json` is ignored until the folder is trusted, so pass `--allowedTools` or `--settings .claude/settings.json` for `claude -p` runs.
6. **Fixed (#28):** to satisfy `component-reuse`, four of five runs wrapped the hidden file picker in `<Input type="file" hidden>`. A hidden file input (and `type="hidden"`) is no longer reported.
