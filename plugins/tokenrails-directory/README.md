# Tokenrails

Tokenrails keeps Claude on your design system. Your design tokens and component guidelines become a contract: Claude builds screens with the tokens and components you already have, chooses each one by its usage note, adds what the system lacks with a usage note of its own instead of inventing a value, and checks its work before it finishes.

## What this plugin adds

A skill, `tokenrails`, that Claude uses whenever it writes or changes styles, components or screens (CSS, Tailwind classes, inline styles). It has no hooks, scripts or servers of its own.

The skill tells Claude to run the open-source [Tokenrails CLI](https://www.npmjs.com/package/tokenrails), pinned to the release that matches this plugin, in your project: `npx tokenrails@0.13.0 brief` to read the whole design system in one short pass, `npx tokenrails@0.13.0 add` to add a missing token with its usage note, and `npx tokenrails@0.13.0 check` before it finishes. These are ordinary terminal commands that Claude asks to run like any other. They read your project's token file, component guidelines, stylesheets and components, write only to your token file (and the CSS compiled from it) when adding a token, and send nothing anywhere. `npx` downloads the CLI from the npm registry the first time and keeps it in npm's cache, or uses the copy in your project if it has the same version. The CLI is open source; its code is in the same repository as this plugin.

## Set up your project

The skill works in projects that describe their design system in a `.tokenrails.json` at the project root, such as:

```json
{
  "tokens": "design/tokens.json",
  "include": ["src"]
}
```

`tokens` is your token file: DTCG `tokens.json`, a CSS file of custom properties, or `tailwind.config.js`. `include` lists the folders to check. Component guidelines go in `design/components.json`. See the [main README](https://github.com/iakbasak/tokenrails#readme) for every option.

## Privacy

Tokenrails collects nothing and sends nothing anywhere. See the [privacy policy](https://github.com/iakbasak/tokenrails/blob/main/PRIVACY.md).

## License

MIT
