# Tokenrails

Tokenrails keeps Claude on your design system. Your design tokens and component guidelines become a contract: Claude builds screens with the tokens and components you already have, chooses each one by its usage note, adds what the system lacks with a usage note of its own instead of inventing a value, and checks its work before it finishes.

## What this plugin adds

A skill, `tokenrails`, that Claude uses whenever it writes or changes styles, components or screens (CSS, Tailwind classes, inline styles). It has no hooks, scripts or servers of its own.

The skill tells Claude to run the open-source [Tokenrails CLI](https://www.npmjs.com/package/tokenrails) in your project: `npx tokenrails brief` to read the whole design system in one short pass, `npx tokenrails add` to add a missing token with its usage note, and `npx tokenrails check` before it finishes. These are ordinary terminal commands that Claude asks to run like any other. They read your project's token file, component guidelines, stylesheets and components, write only when adding a token, and send nothing anywhere. `npx` downloads the CLI from the npm registry the first time.

## Set up your project

In your project:

```bash
npm install --save-dev tokenrails
npx tokenrails init
```

`init` adds `.tokenrails.json` (point `"tokens"` at your token file: DTCG `tokens.json`, a CSS file of custom properties, or `tailwind.config.js`) and a hook in the project's `.claude/settings.json` that checks every stylesheet and component Claude edits, right after the edit, so Claude fixes findings in the same turn. Without that hook, Claude checks its work once, at the end.

To get the hook in every project instead, install the full plugin from the Tokenrails marketplace:

```
/plugin install tokenrails --marketplace iakbasak/tokenrails
```

See the [main README](https://github.com/iakbasak/tokenrails#readme) for every option.

## Privacy

Tokenrails collects nothing and sends nothing anywhere. See the [privacy policy](https://github.com/iakbasak/tokenrails/blob/main/PRIVACY.md).

## License

MIT
