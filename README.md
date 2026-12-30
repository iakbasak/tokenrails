# Tokenrails

**Your design system already has a Button. Tokenrails makes sure your AI agent uses it.**

[![CI](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml/badge.svg)](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/tokenrails)](https://www.npmjs.com/package/tokenrails)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)

Coding agents rebuild components you already have, and write `#3b3fd8` where you have a token for it. Tokenrails is a checker that reads every UI edit Claude Code or Codex makes. When an edit leaves your design system, the agent hears what to use instead and fixes it in the same turn.

![The agent builds a CustomButton; the hook says the system has Button and how to use it, and the agent uses Button instead](docs/images/tokenrails-components.gif)

<sub>Tokenrails' output in this clip is real; the agent's steps are replayed.</sub>

## What the agent sees

```text
src/Promo.tsx:3  markup-values  hand-written 24px in an inline style (padding)
    use var(--space-6)
src/Promo.tsx:4  component-reuse  hand-written <button> where Button exists
    use <Button> from @/components/Button
```

It catches:

- **Rebuilt components:** a hand-written `<button>`, a `CustomDialog` next to your `Modal`, a variant you don't have, a card with its own padding.
- **Values off the system:** colours, sizes, type, shadows and durations, in CSS, Tailwind classes, inline styles and CSS-in-JS.

The rules come from your own files: your tokens, and a short list of your components.

## Start in five minutes

You need Node.js 20.19 or later and a project with some UI code.

**1. Install it.**

```bash
npm install --save-dev tokenrails
npx tokenrails init
```

`init` adds a config file (`.tokenrails.json`), and a skill and hooks for Claude Code. For Codex, run `npx tokenrails init --codex`, then approve the hooks with `/hooks` in Codex.

If your UI code isn't in `src`, change `"include"` in `.tokenrails.json`, for example to `["app", "components"]`.

**2. Show it your tokens.**

| You have                                 | Do this                                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| shadcn/ui, or a Tailwind v3 config       | Nothing. `init` found it.                                                                    |
| CSS variables, or a Tailwind v4 `@theme` | Set `"tokens"` in `.tokenrails.json` to that CSS file.                                       |
| A `tokens.json` (Design Tokens format)   | Set `"tokens"` to it, unless it is already at `design/tokens.json`.                          |
| No tokens yet                            | Run `npx tokenrails draft`, then [connect it to your page](docs/setup.md#no-token-file-yet). |

**3. List a component.** Start with the one agents rebuild most. Put this in `design/components.json`, with your own paths (with shadcn/ui, `init` has drafted it for you):

```json
{
  "Button": {
    "usage": "Every action: submit, confirm, open a dialog.",
    "import": "@/components/Button",
    "files": ["src/components/Button.tsx"],
    "replaces": ["button"]
  }
}
```

**4. See it work.**

```bash
npx tokenrails check
```

This lists everything in the project that is off the system today. You don't have to fix it first: in a git project, the agent only hears about the lines it changes.

Now start Claude Code in the project and ask for some UI, such as _"Add a pricing section with three plans."_ Every edit is checked as it is made.

## Does it help?

We gave Claude the same page to build, with and without Tokenrails, and counted the runs that ended with something off the system:

| Design system                                            | Model    | Without | With   |
| -------------------------------------------------------- | -------- | ------- | ------ |
| [Primer](examples/primer), GitHub's own: 1,186 tokens    | Sonnet   | 4 of 5  | 0 of 5 |
| [Our example](examples/large): 119 tokens, 36 components | Sonnet   | 5 of 5  | 0 of 5 |
| [Our example](examples/large): 119 tokens, 36 components | Opus 5.5 | 6 of 8  | 0 of 8 |

These are small tests, counted with Tokenrails' own check. On Primer the agent kept to the tokens without help, and Primer's own linter found no real difference (6 findings against 5). What changed was components: four of five runs without Tokenrails hand-wrote a `<button>` where Primer has one. Cost came out about the same. [All results, and how we ran them](docs/results.md).

## What it doesn't do

- It reads code, not the rendered screen. Layout and visual quality are still yours to judge.
- It finds rebuilt components by element, class and name, not by how they look. A copy with an unrelated name can slip through.
- It checks edits as they are made in Claude Code and Codex. For other tools, and for people, use the [GitHub Action](docs/github-action.md), which checks every pull request.

## More

- [Setup](docs/setup.md): every token format, shadcn/ui, Tailwind, Codex, the Claude Code plugin, all options and commands
- [Component guidelines](docs/components.md): variants, locked styles, examples
- [Rules](docs/rules.md): what each rule catches, and how it picks a suggestion
- [GitHub Action](docs/github-action.md): the same check on every pull request
- [Results](docs/results.md) and [roadmap](docs/roadmap.md)
- [Contributing](CONTRIBUTING.md) and [privacy](PRIVACY.md): Tokenrails sends nothing anywhere

Tokenrails grew out of [Personalised Banner Engine](https://github.com/iakbasak/personalized-banner-engine) and its design system, Mavera. [MIT](LICENSE) © Ilhan Akbasak
