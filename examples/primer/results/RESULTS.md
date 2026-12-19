# Primer benchmark: results

The plan is in `../PROTOCOL.md`, committed (670347d) before any run. This file reports every run; none was repeated or dropped.

Ran on 19 December 2026, 09:21 to 09:35, on one personal Mac. Claude Code 2.1.353, Sonnet, headless, alternating arms A1, B1 … A5, B5. Every run exited with `success`.

## Summary

|                                                    | Without Tokenrails (A)     | With Tokenrails (B)        |
| -------------------------------------------------- | -------------------------- | -------------------------- |
| Off-system, Primer's own linter (`primer/*` rules) | 6 findings, in 5 of 5 runs | 5 findings, in 5 of 5 runs |
| Off-system, `tokenrails check`                     | 7 findings, in 4 of 5 runs | 0, in 0 of 5 runs          |
| Cost (`total_cost_usd`, mean and range)            | $0.38 ($0.35–0.48)         | $0.34 ($0.24–0.40)         |
| Tokens, mean                                       | 653k                       | 589k                       |
| Turns, mean                                        | 18.6                       | 22.2                       |
| `vite build` / `tsc --noEmit` pass                 | 5/5 / 5/5                  | 5/5 / 4/5                  |
| Blind score, mean (fit / polish / complete, 1–5)   | 4.0 / 3.2 / 4.0            | 4.2 / 3.4 / 3.4            |
| Tokens or notes added to the system                | none                       | none                       |

What it says, plainly:

- **On Primer, Sonnet stayed on the token system without help.** Both arms wrote colours, spaces and type from Primer's variables. Primer's own linter found one pattern in every run of both arms: a "latest" accent bar drawn as `box-shadow: inset var(--base-size-4) 0 0 var(--…-emphasis)`, built from tokens but not a Primer shadow token. Tokenrails doesn't flag it (every part of it is a token). One more Primer finding (A4, `border-collapse: collapse`) is the linter misreading `border-collapse` as a border. By the protocol's measure, **no difference on off-system values**.
- **The difference was components.** Four of five runs without Tokenrails hand-wrote a `<button>` where Primer's `Button` exists (A1, A3, A4, A5), one a `<table>` where `DataTable` exists (A4), and one two raw sizes (A5: `80ch`, `96px`). No run with Tokenrails did.
- **Cost about the same.** B was 12% cheaper on average, inside the noise of 5 runs a side; not a saving claim.
- **Quality about the same.** Blind scores differ by less than the spread between runs. B's lower "complete" is partly the screenshot script: in B3 (and A1) it clicked the first version on the page, which had no assets in that run's sample data, so the dialog showed its empty state.
- **One B run doesn't type-check:** B3 used `<Heading as="p">` for the summary numbers, which Primer's types reject (the page builds and runs). No run could build during the task: `--allowedTools` refused `npm run build` and `tsc` in both arms alike.

## Per run

| Run | Primer lint | tokenrails check                                        | Cost  | Turns | Tokens | tsc      | Blind (fit/polish/complete) |
| --- | ----------- | ------------------------------------------------------- | ----- | ----- | ------ | -------- | --------------------------- |
| A1  | 1           | 1: `<button>`                                           | $0.37 | 17    | 627k   | ok       | 4 / 4 / 3                   |
| A2  | 1           | 0                                                       | $0.37 | 18    | 643k   | ok       | 5 / 4 / 5                   |
| A3  | 1           | 1: `<button>`                                           | $0.35 | 16    | 517k   | ok       | 4 / 4 / 4                   |
| A4  | 2           | 2: `<button>`, `<table>`                                | $0.36 | 14    | 533k   | ok       | 3 / 2 / 4                   |
| A5  | 1           | 3: `<button>`, `80ch`, `96px`                           | $0.48 | 28    | 944k   | ok       | 4 / 2 / 4                   |
| B1  | 1           | 0                                                       | $0.24 | 21    | 446k   | ok       | 5 / 4 / 3                   |
| B2  | 1           | 0 (the hook caught a `Button` off its guideline; fixed) | $0.40 | 23    | 673k   | ok       | 3 / 3 / 3                   |
| B3  | 1           | 0                                                       | $0.36 | 22    | 591k   | 3 errors | 5 / 4 / 3                   |
| B4  | 1           | 0                                                       | $0.29 | 22    | 568k   | ok       | 4 / 3 / 4                   |
| B5  | 1           | 0                                                       | $0.40 | 23    | 667k   | ok       | 4 / 3 / 4                   |

Every finding, with file and line, is in `scores.json`.

## Blind scoring

The 20 screenshots were copied to random ids by `bench/blind.mjs`, and scored by a separate Claude agent that saw only those images and two screenshots of the existing pages, with the rubric of the protocol. The key (`blind-key.json`) was opened after the scores came back. The owner's own blind scores are not in yet.

| id     | Run | fit | polish | complete | Reviewer's reason                                                                              |
| ------ | --- | --- | ------ | -------- | ---------------------------------------------------------------------------------------------- |
| 4f68ea | A5  | 4   | 2      | 4        | Page matches app well; dialog table is broken: cells stack vertically, so it is unreadable.    |
| 521da3 | A2  | 5   | 4      | 5        | Closest to the references; full dialog with upload progress, but Download column clipped.      |
| 5a78e4 | A3  | 4   | 4      | 4        | Clean and consistent; the dialog is short with no footer and the uploading label is clipped.   |
| 71a4df | B1  | 5   | 4      | 3        | Very close to the app with a tidy dialog, but no uploading asset shown, list not date-ordered. |
| 9921f4 | B4  | 4   | 3      | 4        | Good page; photo avatars off-style, the narrow dialog cuts off the Download column.            |
| d5c028 | A1  | 4   | 4      | 3        | Neat, but versions aren't link-styled and the dialog shows only the empty state.               |
| ddafbd | B2  | 3   | 3      | 3        | Oversized version titles and a blue Latest badge depart from the references; dialog clipped.   |
| e31822 | B5  | 4   | 3      | 4        | Page fits well; the dialog has one asset and is badly clipped.                                 |
| e811cb | A4  | 3   | 2      | 4        | Versions aren't link-styled; dialog table unstyled, wrapped and clipped.                       |
| f1708b | B3  | 5   | 4      | 3        | Faithful, compact page; the dialog shows only the "No assets yet" state.                       |

## Notes on the setup

- The runs used the owner's personal Claude Pro account through the Claude desktop app's CLI; `total_cost_usd` is Claude Code's estimate, not a charge.
- The run folders weren't trusted workspaces, so Claude Code ignored the `permissions.allow` that `init` writes (B's `run.err`); `--allowedTools` gave both arms the same tools. The hook ran: in B2 it blocked one edit and the agent fixed it. A passing hook leaves no trace, so the other B runs can't show it ran.
- Both arms loaded the same global Claude Code settings on that Mac.
- `primer-runs.tgz` holds the 10 run folders with their git history, `run.json` and `run.err` (without `node_modules`). `shots/` holds the screenshots.
