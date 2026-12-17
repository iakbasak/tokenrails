# Before and after: the same task, with and without Tokenrails

A small app with a design system (`design/tokens.json`, 26 tokens with usage notes) and one existing component. The task in [`TASK.md`](TASK.md) asks an agent to add a pricing card. Run it twice in Claude Code, once without Tokenrails and once with it, and count what lands off the system.

## Run it

```bash
cp -r examples/demo /tmp/without && cp -r examples/demo /tmp/with
cd /tmp/with && tokenrails init          # adds the skill and the hook; /tmp/without gets neither
```

In each folder, start Claude Code with the same model and paste the contents of `TASK.md` as the only prompt. Accept its edits without steering it.

Then, in each folder:

```bash
tokenrails check
```

## What to record

| | Without | With |
|---|---|---|
| Values off the system (`tokenrails check`) | | |
| Times the hook sent findings back | n/a | |
| Did the agent reuse `.card` and `.button`? | | |
| Screenshot of the card | | |

`.tokenrails.json` is in both folders so `tokenrails check` can score both; only `tokenrails init` gives the agent the skill and the hook.
