# Tokenrails for Claude Code

Tokenrails keeps Claude on your design system. Your design tokens and component guidelines become a contract: Claude builds screens with the tokens and components you already have, and every stylesheet and component it edits is checked before it moves on.

## Install

In Claude Code (2.1.275 or later):

```
/plugin install tokenrails --marketplace iakbasak/tokenrails
```

Or from your shell:

```bash
claude plugin marketplace add iakbasak/tokenrails
claude plugin install tokenrails@tokenrails
```

## What the plugin adds

- **A skill** (`tokenrails`) that Claude uses whenever it writes or changes styles, components or screens. It tells Claude to read your token file and component guidelines first, to choose tokens by their usage notes, and to reuse components instead of hand-writing look-alikes.
- **A hook** that runs after every `Edit`, `MultiEdit` or `Write`. It checks the edited file with the Tokenrails CLI. If the file uses a hard-coded colour, size or spacing, or uses a component off its guideline, Claude gets the findings with the token or component to use instead, and fixes them in the same turn.

## Set up your project

The plugin works in projects that have a `.tokenrails.json`. In other projects the hook does nothing. In your project:

```bash
npm install --save-dev tokenrails
npx tokenrails init --plugin   # adds .tokenrails.json only; the plugin brings the skill and the hook
```

Then point `"tokens"` in `.tokenrails.json` at your token file (DTCG `tokens.json`, a CSS file of custom properties, or `tailwind.config.js`). See the [main README](https://github.com/iakbasak/tokenrails#readme) for every option.

## What it runs

The hook runs `hooks/check.mjs`, a short Node script in this plugin; Claude Code starts it with `node` directly, so it works the same on macOS, Linux and Windows (with or without Git Bash). It reads only the file Claude just edited and your project's token and component files, and sends nothing anywhere. It uses the Tokenrails CLI installed in your project (`node_modules/tokenrails`). If the project doesn't have it, it runs the pinned release with `npx`, which downloads it from the npm registry once. If your project's `.claude/settings.json` already runs `tokenrails check --hook` (from a plain `tokenrails init`), the plugin's hook steps aside so files aren't checked twice.

## License

MIT
