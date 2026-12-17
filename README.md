# Tokenrails

**Keep AI agents on your design system.**

[![CI](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml/badge.svg)](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)
![Status: early](https://img.shields.io/badge/status-early%20(v0.1)-b3122e)

Coding agents write UI in the style of the average website, not in yours. They reach for `#3b3fd8` instead of `var(--system)`, `16px` instead of `var(--space-4)`, and build a new button when you already have one.

Tokenrails makes your design system the contract. It reads **your** tokens and their usage notes, gives the agent the rules, checks every stylesheet it edits, and sends what's off the system straight back so the agent fixes it in the same turn. The same check runs in CI, so nothing off the system is merged.


## How it works

```text
agent edits a stylesheet
        │
        ▼
Claude Code hook ──► tokenrails check --hook
        │
        ├── on the system ─────────► the edit stays; CI checks it again on the pull request
        │
        └── raw value found ───────► "use var(--space-4)" goes back to the agent,
                                     which fixes it before it moves on
```

```text
$ npx tokenrails check
src/button.css:2  raw-values  hex colour #3b3fd8 in `color: #3b3fd8`
    use var(--system)
src/button.css:3  raw-values  raw length, time or angle 16px in `padding: 16px`
    use var(--space-4)
src/button.css:5  undefined-variable  --brand is not a token

3 value(s) off the system. Use the suggested token, or add a token with a usage note to design/tokens.json first.
```

Suggestions come from the token family the property needs: `16px` in `padding` suggests a space token, in `font-size` a text token, and a `500` weight is never matched to a `500` z-index.

Components are checked too, where agents drift most:

```text
src/components/PricingCard.tsx:4  markup-values  hand-written #4338ca in the class `bg-[#4338ca]`
    use bg-[var(--accent)]
```

With Tailwind v4 theme variables (`--color-accent`) or a Tailwind v3 config (`colors.accent`), the suggestion is the utility itself: `bg-accent`.

### Tailwind v3

Point `tokens` at `tailwind.config.js` (`tokenrails init` does this when it finds one). Tokenrails reads `theme` and `theme.extend`: colours, spacing, radius, font sizes, weights and families, line heights, letter spacing, shadows, z-indexes, opacities and durations. A comment above a value, or after it on the same line, is its usage note:

```js
module.exports = {
  theme: {
    colors: {
      // Primary actions and links
      primary: { DEFAULT: '#3b3fd8', 600: '#2f33b0' },
      surface: '#ffffff', // Page and card ground
    },
  },
}
```

```text
src/Card.tsx:3  markup-values  hand-written #2f33b0 in the class `hover:bg-[#2f33b0]`
    use bg-primary-600
src/Card.tsx:3  markup-values  hand-written 8px in an inline style (padding-top)
    use the class pt-2
src/card.css:2  raw-values  hex colour #3b3fd8 in `background: #3b3fd8`
    use theme('colors.primary.DEFAULT')
```

v3 tokens are not CSS variables, so stylesheets get `theme()` and inline styles get the class. Tailwind's default palette and scale count only if your config lists them: your system is what you wrote down. The config is loaded as Tailwind loads it (CommonJS, ESM or, on Node 22.18 and later, TypeScript), so run `npm install` in the project first if it uses plugins or `tailwindcss/colors`.

## Quick start

Tokenrails needs Node.js 20.19 or later. In your project:

```bash
npm install --save-dev tokenrails
npx tokenrails init     # adds .tokenrails.json, the Claude Code skill and the hook
npx tokenrails tokens   # lists your tokens and any without a usage note
npx tokenrails check    # checks every stylesheet and component; add it to CI
```

pnpm, yarn and bun work the same way (`pnpm add -D tokenrails`, `pnpm exec tokenrails init`). To try it without installing, run `npx tokenrails check`.

`.tokenrails.json`:

```json
{
  "tokens": "design/tokens.json",
  "include": ["src"],
  "exclude": ["src/styles/tokens.css"],
  "runtime": ["banner-colour"],
  "off": []
}
```

- `tokens`: your token file.
- `include` / `exclude`: folders to check, and files to skip (generated token CSS, vendor styles).
- `runtime`: custom properties set from data at runtime, which aren't tokens.
- `off`: rule ids to switch off.

## What it reads

| Source | File |
|---|---|
| Claude Design System | `tokens.json` with `name`, `value` and `usage` per token |
| W3C Design Tokens (DTCG) | JSON with `$value` and `$description` |
| CSS custom properties | `--name: value;`, with a `/* usage */` comment on the line above |
| Tailwind v4 theme | the CSS file with your `@theme { --color-*: …; --spacing-*: … }` block |
| Tailwind v3 config | `tailwind.config.js` (`.cjs`, `.mjs`, `.ts`): `theme` and `theme.extend`, with comments as usage notes |
| Figma variables | planned |

## Rules

| Rule | Catches |
|---|---|
| `raw-values` | Hex and colour functions (including `color-mix()`), named colours, px/rem/em/ms/deg and other units, raw font weights, opacities, z-indexes |
| `local-tokens` | Custom properties outside the token file that hold a raw value, such as `--motion-fast: 120ms` or `--hover: color-mix(…)`: a token made up on the spot. Ones built only from tokens (`--gap: var(--space-2)`) are fine |
| `undefined-variable` | `var(--x)` where `--x` is neither a token, a custom property the file sets, nor listed in `runtime` |
| `markup-values` | Hand-written values in components (`.tsx`, `.jsx`, `.html`, `.vue`, `.svelte`, `.astro`): Tailwind arbitrary classes such as `bg-[#3b3fd8]`, `p-[16px]`, `text-[13px]`, and inline styles such as `style={{ color: '#fff' }}` |
| `missing-usage` (via `tokenrails tokens`) | Tokens without a usage note |

Allowed literals: `0`, percentages, `fr`, viewport units, unitless multipliers in `calc()`, breakpoints in `@media` and `@container`, anything inside `url()`.

## See the difference

[`examples/demo`](examples/demo) is a small app with a design system and one task for an agent: build a pricing section with hover, focus, disabled and sale states. We gave the same task to Claude Opus 5.5 in Claude Code three times without Tokenrails and three times with it, with no steering:

| Run | Without Tokenrails | With Tokenrails |
|---|---|---|
| 1 | 5 values off the system | 0 |
| 2 | 2 | 0 |
| 3 | 4 | 0 |

Without Tokenrails the agent hand-wrote durations, sizes and hover colours, once in a private `:root` block of its own. With Tokenrails it added the missing tokens to `design/tokens.json`, each with a usage note, and then used them.

| Without Tokenrails (run 1) | With Tokenrails (run 3) |
|---|---|
| ![Pricing section built without Tokenrails](docs/images/demo-without.png) | ![Pricing section built with Tokenrails](docs/images/demo-with.png) |

The screenshots are the agents' code as written, shown in the Yearly state. The demo's README has the steps to run it yourself.

## Architecture

Three layers, each a set of small modules, so a new source, rule or agent never touches the core:

- **Adapters** (`src/adapters`) read tokens from a source into one model.
- **Rules** (`src/rules`) check stylesheets against that model.
- **Agent connections** (`skill/`, `tokenrails init`) put the rules in front of the agent: a Claude Code skill and a `PostToolUse` hook today, Cursor and Codex rule files next. CI works everywhere.

## Roadmap

1. **v1, the contract in code:** Tailwind v3 config (done), component guideline checks, a generated living style guide, publishing to npm and the Claude Code plugin marketplace.
2. **v1.x, first mobile platform:** React Native (`StyleSheet.create` and style props), reusing the component checks.
3. **v2, closer to the source:** Figma variables, a brand-specific starter set for teams with no system yet, Cursor and Codex. Native mobile: SwiftUI (`.padding(16)`, `Color(red:…)`) and Jetpack Compose (`16.dp`, `Color(0xFF…)`), with suggestions in each platform's own token names (`Spacing.md`, `AppTheme.spacing.md`) from the same token file. Flutter after that.
4. **v3, team visibility:** adherence over time ("94% → 98% on system this month") and a team view.

## Where it comes from

Tokenrails grew out of [Personalised Banner Engine](https://github.com/iakbasak/personalized-banner-engine), whose design system, Mavera, is enforced the same way: 241 tokens with usage notes, a build that fails on any raw value, and an agent that had to stay on the system to build it. Mavera is the first project Tokenrails checks.

## Licence

[MIT](LICENSE) © Ilhan Akbasak
