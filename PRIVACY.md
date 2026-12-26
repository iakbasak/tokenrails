# Privacy

Tokenrails is open-source software that runs on your own computer. This page covers the Tokenrails CLI (the `tokenrails` npm package), the Tokenrails plugin and skill for Claude Code, and the GitHub Action. It was last updated on 26 December 2026.

## In short

Tokenrails collects nothing. It has no accounts, no analytics, no telemetry and no servers of its own. It doesn't send your code, your files or anything about you anywhere.

## What it reads

Only files in your project, on your computer:

- `.tokenrails.json`, your token file (such as `design/tokens.json`, a CSS file or `tailwind.config.js`) and your component guidelines (`design/components.json`).
- The stylesheets and components it checks: the folders named in `.tokenrails.json`, or the files you or Claude name.
- With `--changed` or in a hook, the git history of those files (`git diff`, `git status`, `git show`), to report only the lines that changed.
- With a Tailwind config as the token file, Tokenrails loads that config the way Tailwind does, which runs it as code on your computer.
- In a Claude Code or Codex hook, the event the agent sends on standard input: which tool ran and which file it edited.

## What it writes

Only when a command asks it to, and only on your computer:

- `tokenrails init`: `.tokenrails.json`, and for the agent you choose, its skill, hook settings (`.claude/settings.json` or `.codex/hooks.json`) and a note in `AGENTS.md`.
- `tokenrails add`, `draft` and `build`: your token file, your component guidelines and the compiled CSS file `.tokenrails.json` names.
- `--sarif <file>`: the report file you name.
- During an agent session, a small file in your system's temporary folder that lists the files the agent wrote, so the end-of-session check doesn't repeat itself. It holds file names only.

## Network

Tokenrails itself makes no network requests. Two things around it do:

- **npm.** `npx tokenrails …` and `npm install tokenrails` download the package from the npm registry (registry.npmjs.org), under [npm's privacy policy](https://docs.npmjs.com/policies/privacy). After the first download, npm uses its local cache.
- **Your agent.** When Claude or another agent runs Tokenrails, the output (findings, the design-system brief) goes into the agent's conversation, like any other command's output, and is handled under that agent's own terms. Tokenrails doesn't send it anywhere itself.

The Claude Code plugin adds a skill (instructions for Claude) and, in the full plugin from the Tokenrails marketplace, a hook that runs the CLI after each edit. Neither collects or sends data.

## Contact

Questions about privacy: open an issue at [github.com/iakbasak/tokenrails/issues](https://github.com/iakbasak/tokenrails/issues).
