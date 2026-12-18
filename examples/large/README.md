# Atlas (Tokenrails large example)

A made-up admin app with a full-size design system: about 120 tokens in `design/tokens.json` (compiled to `src/styles/tokens.css`), 36 components in `src/components` with their guidelines in `design/components.json`, and two existing pages in `src/pages`.

It is used to measure how much an agent reads, and spends, building a new page on a real-size system. The task is in `TASK.md`.

## Running the task headless

`claude -p` in a folder that hasn't been opened in Claude Code before treats it as untrusted, and ignores the permissions in its `.claude/settings.json`. Give the same tools on the command line, to both arms:

```bash
claude -p "$(cat TASK.md)" --allowedTools "Read" "Edit" "Write" "Bash(tokenrails:*)" "Bash(npx tokenrails:*)"
```

On Windows, where Claude Code runs commands through PowerShell, add `"PowerShell(tokenrails:*)" "PowerShell(npx tokenrails:*)"`. The folder without Tokenrails must not have it installed at all: an agent that finds it in `node_modules` uses it.
