[← Tokenrails](../README.md)

# Results

[`examples/demo`](../examples/demo) is a small app with a design system and one task for an agent: build a pricing section with hover, focus, disabled and sale states. We gave the same task to Claude Opus 5.5 in Claude Code three times without Tokenrails and three times with it, with no steering:

| Run | Without Tokenrails      | With Tokenrails |
| --- | ----------------------- | --------------- |
| 1   | 5 values off the system | 0               |
| 2   | 2                       | 0               |
| 3   | 4                       | 0               |

Without Tokenrails the agent hand-wrote durations, sizes and hover colours, once in a private `:root` block of its own. With Tokenrails it added the missing tokens to `design/tokens.json`, each with a usage note, and then used them.

| Without Tokenrails (run 1)                                           | With Tokenrails (run 3)                                        |
| -------------------------------------------------------------------- | -------------------------------------------------------------- |
| ![Pricing section built without Tokenrails](images/demo-without.png) | ![Pricing section built with Tokenrails](images/demo-with.png) |

The screenshots are the agents' code as written, shown in the Yearly state. The demo's README has the steps to run it yourself.

## On a full-size system, and what it costs

[`examples/large`](../examples/large) has 119 tokens and 36 components. The task is a new Media page: an image uploader with progress, a grid or list, search, an empty state and a dialog with a table. We ran it 8 times without Tokenrails and 8 times with it (autopilot, `tokenrails brief`), with Claude Opus 5.5 in Claude Code:

|                                | Without Tokenrails | With Tokenrails |
| ------------------------------ | ------------------ | --------------- |
| Runs with off-system findings  | 6 of 8             | 0 of 8          |
| Cost per page, mean (median)   | $0.88 ($0.83)      | $0.80 ($0.80)   |
| Total tokens, mean (median)    | 749k (679k)        | 757k (680k)     |
| Component sources opened, mean | 16                 | 6.5             |

Without Tokenrails the agent hand-wrote an `<input>` where the system has `Input`, and used raw sizes such as 200px and 4ch. With Tokenrails every run was clean, and the agent added what was missing to the system (a Dropzone component and a progress token, with guidelines). Token use came out about even. The runs vary a lot, so we don't claim a saving: Tokenrails keeps agents on the system without raising what they spend.

The same task with Claude Sonnet, on Windows, 5 runs each:

|                                | Without Tokenrails | With Tokenrails |
| ------------------------------ | ------------------ | --------------- |
| Runs with off-system findings  | 5 of 5             | 0 of 5          |
| Findings per run, mean         | 7 (4 to 9)         | 0               |
| Cost per page, mean            | $0.63              | $0.57           |
| Total tokens, mean             | 967k               | 1.16M           |
| Component sources opened, mean | 15                 | 11.6            |
| Time per page, mean            | 2.8 min            | 2.8 min         |

Without Tokenrails every run hand-wrote an `<input>` where `Input` exists, some a `<button>` or a copy of `Link`, with raw sizes such as 240px and 400px; one added an unregistered Dropzone. With Tokenrails every run was clean, and none loosened `.tokenrails.json`. Details: [`examples/large/RESULTS-sonnet-windows.md`](../examples/large/RESULTS-sonnet-windows.md). It read more tokens, most of them cheap cache reads, and wrote fewer, so cost came out about even again.

## On a design system we didn't write: Primer

The runs above use systems we wrote. [`examples/primer`](../examples/primer) is an app on [Primer](https://primer.style), GitHub's design system, as it ships: 1,186 tokens with Primer's own notes, and Primer React with its own docs for agents. The task is a Releases page. The plan was committed before any run ([`PROTOCOL.md`](../examples/primer/PROTOCOL.md)), and off-system values were counted with Primer's own linter, `@primer/stylelint-config`, so the measure isn't ours. Claude Sonnet, 5 runs each:

|                                        | Without Tokenrails | With Tokenrails |
| -------------------------------------- | ------------------ | --------------- |
| Primer's linter, findings              | 6                  | 5               |
| `tokenrails check`, runs with findings | 4 of 5 (7 in all)  | 0 of 5          |
| Cost per page, mean                    | $0.38              | $0.34           |
| Blind score, fit / polish (1–5)        | 4.0 / 3.2          | 4.2 / 3.4       |

On Primer the agent kept to the tokens without help: both arms wrote colours, spaces and type from Primer's variables, and Primer's linter found the same one pattern in each run. The difference was components: four of five runs without Tokenrails hand-wrote a `<button>` where Primer's `Button` exists, and one a `<table>` where `DataTable` exists. No run with Tokenrails did. Cost and the look of the page came out about the same. Every run, finding and screenshot: [`examples/primer/results/RESULTS.md`](../examples/primer/results/RESULTS.md).

So on a mature, well-documented system, expect Tokenrails to matter most for components; on a younger system with fewer notes, for values too.
