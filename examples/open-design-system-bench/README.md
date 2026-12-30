# On an independent benchmark: Open Design System Bench

[Open Design System Bench](https://github.com/christophhdesign/open-design-system-bench) (MIT) measures how well coding agents follow a design system. We didn't write it, so its tasks and scores aren't ours. This folder sets it up to compare one design system, [Primer](https://primer.style), without Tokenrails and with it.

**Status: prepared, not run.** No agent has run here yet and there are no results. The plan below is written before any run.

## The two arms

|                   | `primer-a`                                             | `primer-b`                                                            |
| ----------------- | ------------------------------------------------------ | --------------------------------------------------------------------- |
| Design system     | Primer React 38.50.0, Primer's tokens with their notes | the same                                                              |
| Instructions      | `agents-both.md`: where Primer's own docs are          | the same, and `agents-tokenrails.md`                                  |
| Tokenrails 0.14.1 | none                                                   | `init --autopilot`: skill, edit hook, stop hook, component guidelines |
| Graded against    | the types and props `@primer/react` ships              | the same                                                              |

The ids say nothing about Tokenrails, because the bench's judge is shown them.

## What differs from the bench, and from normal use

To be stated with any result:

- **The bench's code is unchanged.** Both arms are ordinary systems in a config of their own. The bench keeps the operator's own settings, plugins and hooks out of a run, but it does load the project's. Tokenrails is part of the project, as after `tokenrails init`.
- **The agent has no shell in the bench.** It can't run `tokenrails brief`, `check` or `add`. The output of `brief` is saved as a file for it to read (`design/brief.txt`); the hooks run the checks.
- **The app template is Primer's, not the bench's default.** It has Primer's provider, stylesheet and icons, and no Tailwind, which Primer apps don't use. Both arms have the same one.
- **Guidelines.** The 27 of [`examples/primer`](../primer), written before we saw this bench, and every other component Primer lists and hasn't deprecated, by name and import only. None were added for the bench's tasks.

## What the bench can and can't show

Its mechanical checks look for components and props that don't exist, foreign imports, raw values, accessibility and type errors. **A hand-written `<button>` next to `Button` costs nothing there**, as long as the file uses some Primer component; only the judge might mark it down. That was the main difference in [our own Primer test](../primer/results/RESULTS.md).

We ran four of those checks (all but the type check) on the ten pages from that test: 97.5 of 100 on average without Tokenrails, 99 with it, weighted as the bench does. Both are near the top, and part of the gap is the 1px of visually-hidden text, which isn't a mistake. (One page with Tokenrails failed the type check, none without.) So on Primer, a tie on the bench's score is the likely result. `score.mjs` reports `tokenrails check` next to it, which is our own measure and must be labelled so.

## Plan

1. **One pair first:** `confirm-account-deletion`, once per arm. It shows the real cost and that the hook ran. These two are reported, and not counted in step 2.
2. **Small:** the bench's `small` profile, five tasks once per arm, 10 runs. A direction, not a claim.
3. **Repeated:** the same with `--reps 3`, 30 runs, if a claim is wanted.

Model Sonnet, judge Haiku (the bench's defaults), one at a time. Main measure: the bench's overall score per task, A against B. Next to it: its dimensions, `tokenrails check`, cost and turns. Every run is reported; one that fails before writing anything is rerun once and noted. Nothing changes between runs.

## Set up

In an empty folder outside this repository, so no agent finds Tokenrails next door:

```bash
OSB=/path/to/tokenrails/examples/open-design-system-bench
git clone https://github.com/christophhdesign/open-design-system-bench bench
git -C bench checkout d9031d9          # the version this was prepared on
npm --prefix bench install
node "$OSB/setup.mjs" bench kit        # both arms, in a new folder "kit"
cd bench
npx tsx src/cli.ts extract --config ../kit/systems.config.json
```

None of this calls a model. (The bench's `doctor` does: one very small Haiku request.)

## Rehearse without a model

`fake-model.mjs` answers Claude Code with a fixed script: a screen with a raw colour, a raw size and a hand-written `<button>`, then a clean one if it is sent back. Everything around it is real, so it shows whether the hooks run inside the bench. **Its scores are made up and mean nothing.**

```bash
node "$OSB/fake-model.mjs" fake.jsonl &    # listens on 127.0.0.1:4517
env -i PATH="$PATH" HOME="$(mktemp -d)" ANTHROPIC_BASE_URL=http://127.0.0.1:4517 ANTHROPIC_API_KEY=fake \
  npx tsx src/cli.ts run --profile small --config ../kit/systems.config.json \
  --systems primer-a,primer-b --contexts agents-md --label fake
node "$OSB/score.mjs" ../kit runs/<the run>
```

On 30 December 2026 (Claude Code 2.1.358) all 10 rehearsal cells finished: in `primer-b` the edit hook reported the three lines, the stop hook sent the agent back, and the skill loaded; in `primer-a` none of it was there.

## Run

**This uses a real model and costs money or subscription usage.** `node` and `npx` must be on `PATH`, or the hook can't start.

```bash
# Step 1, one pair
npx tsx src/cli.ts run --profile small --config ../kit/systems.config.json \
  --systems primer-a,primer-b --contexts agents-md --tasks confirm-account-deletion --concurrency 1 --label pair
# Step 2, 10 runs
npx tsx src/cli.ts run --profile small --config ../kit/systems.config.json \
  --systems primer-a,primer-b --contexts agents-md --concurrency 1 --label small
node "$OSB/score.mjs" ../kit runs/<the run>
```

If a usage limit is hit, the bench pauses; `run --resume runs/<the run>` goes on from there.
