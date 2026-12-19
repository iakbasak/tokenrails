# Primer benchmark: protocol

Written and committed before any run, so the results can be checked against what was planned. Every run is reported, whatever it shows.

## Question

On a design system we didn't write (Primer), does an agent with Tokenrails write fewer off-system values than the same agent without it, at about the same cost, without the page looking worse?

## Setup

- **Project:** this folder (`examples/primer`) at the commit that adds this file. Primer Primitives 11.10.1, Primer React 38.50.0, both pinned.
- **Task:** `TASK.md`, the same text for every run.
- **Agent:** Claude Code, headless, model Sonnet (`--model sonnet`), one run per folder, no follow-up prompts.
- **Machine:** one personal Mac, one account. Runs go one after another, alternating arms: A1, B1, A2, B2, … A5, B5.
- **Without Tokenrails (A):** a fresh copy of this folder, minus `.tokenrails.json` and `design/components.json`, with Tokenrails not installed anywhere in it. This is a Primer project as teams have one today: Primer's tokens with their notes, and Primer React with its own agent docs in `node_modules/@primer/react/docs/AGENTS.md`.
- **With Tokenrails (B):** a fresh copy of this folder, with Tokenrails installed as a dev dependency from a tarball packed from the same commit (`npm pack`), then `npx tokenrails init`. `.tokenrails.json` has `"decisions": "auto"`, so the agent adds a missing token or variant itself instead of stopping to ask.
- **Command, both arms:**

  ```bash
  claude -p "$(cat TASK.md)" --model sonnet --output-format json \
    --allowedTools "Read" "Edit" "Write" "Glob" "Grep" "Bash(tokenrails:*)" "Bash(npx tokenrails:*)" > run.json
  ```

  Each folder is a git repository with one commit before the run, so the diff is exactly what the agent wrote.

## Measures

Scored after all 10 runs, the same way for both arms, on the files the run changed under `src/`:

1. **Off-system values, Primer's own linter (primary).** `@primer/stylelint-config` 13.6.1, Primer's official stylelint rules, counting only the `primer/*` rules (colors, spacing, typography, borders, box-shadow, …). This is an independent check: Tokenrails didn't write it.
2. **Off-system values, Tokenrails.** `tokenrails check` at the same commit, which also reads inline styles in TSX and component use.
3. **Cost.** `total_cost_usd`, tokens and turns from `run.json`.
4. **Works.** `tsc --noEmit` and `vite build` pass.
5. **Task done.** The seven points of `TASK.md`, each done or not, from the code and the running page.
6. **Quality, blind.** Two screenshots per run (the Releases page, and the dialog open), taken the same way. All 20 images are renamed to random ids and shuffled; the key is saved to a file and not opened until scoring is finished. Scored 1–5 on "looks like it belongs to the rest of the app" and on "visual polish", by a separate Claude agent that sees only the images and the existing pages, and by the project owner.
7. **System changes.** Tokens or component notes the agent added (arm B in autopilot may), listed with their notes.

## What counts as an answer

- Off-system values: reported per run and per arm, both linters. "Fewer" means lower in at least 4 of 5 runs.
- Cost: the means and the range. With 5 runs per arm, a gap under about 20% is "about the same", not a saving or a loss.
- Quality: mean blind score per arm, with every image's score in the results.

## Rules

- No run is repeated or dropped. If a run fails before writing anything (network, rate limit), it is logged and rerun once, and the log says so.
- No change to the task, the project or Tokenrails between runs.
- Results, raw `run.json` files, diffs and images go in `examples/primer/results/` as they are.
