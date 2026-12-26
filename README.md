# Tokenrails

**Keep your design system. Make AI work with it.**

[![CI](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml/badge.svg)](https://github.com/iakbasak/tokenrails/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)
![Status: early](https://img.shields.io/badge/status-early-b3122e)

Coding agents write UI in the style of the average website, not in yours. They reach for `#3b3fd8` instead of `var(--system)`, `16px` instead of `var(--space-4)`, and build a new button when you already have one.

Tokenrails makes your design system the contract. It reads **your** tokens and their usage notes, gives the agent the rules, checks every stylesheet it edits, and sends what's off the system straight back so the agent fixes it in the same turn. The same check runs in CI, so nothing off the system is merged.

![The agent writes raw CSS values; the hook names the token for each, and the agent fixes them in the same turn](docs/images/tokenrails-values.gif)

![The agent builds a CustomButton; the hook says the system has Button and how to use it, and the agent uses Button instead](docs/images/tokenrails-components.gif)

<sub>Tokenrails' output in these clips is real (0.7.0, on [`examples/large`](examples/large)); the agent's steps are replayed.</sub>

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

And so are your components: an agent that writes its own `<button>`, invents a `danger` variant, or gives one card more padding than the rest is sent back to the component you already have.

```text
src/Pricing.tsx:6  component-variants  Button has no variant "danger"
    use one of primary, secondary, ghost
src/Pricing.tsx:7  component-reuse  hand-written <button> where Button exists
    use <Button> from @/components/Button
src/pricing.css:2  component-overrides  `.pricing .card` overrides Card's padding, which the component owns
    use a modifier: card--featured
```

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
npx tokenrails draft    # no token file yet? drafts one from the values your stylesheets already use
npx tokenrails tokens   # lists your tokens and any without a usage note
npx tokenrails build    # compiles tokens.json to the CSS file "css" names
npx tokenrails brief    # the whole design system in one short read (the skill has the agent read this)
npx tokenrails add motion-fast 180ms "Hover and small state changes."   # adds a token the system lacks, with its usage note
npx tokenrails components  # lists your component guidelines, if you have design/components.json
npx tokenrails check    # checks every stylesheet and component; add it to CI
```

`add` won't hide a raw colour inside a composite token: `tokenrails add ring-focus "0 0 0 3px #c7d2fe"` asks for `var(--indigo-200)` when the system has that colour, and otherwise for the colour to be added as its own token first. A see-through shadow colour the system lacks, such as `rgba(0, 0, 0, 0.1)`, is allowed.

pnpm, yarn and bun work the same way (`pnpm add -D tokenrails`, `pnpm exec tokenrails init`). To try it without installing, run `npx tokenrails check`.

### No token file yet

Most projects have their design values scattered through CSS rather than in a token file. `npx tokenrails draft` reads your stylesheets and drafts one, `design/tokens.json`:

- every colour, space, radius, font size, weight, shadow, duration, z-index and opacity used at least twice becomes a token named by its family and value (`space-16`, `color-3b3fd8`);
- `16px` and `1rem`, `#fff` and `#FFFFFF` count as one value;
- custom properties your stylesheets already define keep their names, so `var(--brand)` goes on working;
- each token gets a draft note that says where it is used today (`Draft: colour used 12 times (.btn background, .link color, …)`).

Values used once are left out: they are the one-offs `check` then asks you to replace (`--min 1` keeps them). It never overwrites a token file; with one in place it writes `tokens.draft.json` next to it.

The draft is a start, not a design system. Rename the tokens for their roles and rewrite each note as when to use it, since agents choose tokens by those notes. Claude can do the first pass: _"Rewrite the Draft notes in design/tokens.json from how the tokens are used."_

### shadcn/ui

In a project set up with shadcn/ui, `init` reads shadcn's own `components.json`:

- the theme stylesheet it names (`src/index.css`, `app/globals.css`) is the token file, OKLCH colours and `.dark` included;
- a guideline is drafted for each component shadcn added (`design/components.json`): its import, its `cva()` variants and the element it replaces, so a hand-written `<button>` is reported where `Button` exists;
- the components folder is shadcn's own code, so it isn't checked.

`bg-white` becomes `bg-background`, `text-[#737373]` becomes `text-muted-foreground`. Rewrite the drafted usage notes for your app when you can: agents choose by them.

### As a Claude Code plugin

The plugin brings the skill and the hook to every project you open in Claude Code, so `init` only has to add the config:

```
/plugin install tokenrails --marketplace iakbasak/tokenrails
```

```bash
npx tokenrails init --plugin   # adds .tokenrails.json only
```

In projects without `.tokenrails.json` the plugin's hook does nothing. It uses the project's own Tokenrails, or the release it pins through `npx`. See [plugins/tokenrails](plugins/tokenrails/README.md).

In Anthropic's plugin directory, Tokenrails is listed as the skill alone ([plugins/tokenrails-directory](plugins/tokenrails-directory/README.md)): the directory takes hooks only from verified publishers. There, `npx tokenrails init` in the project adds the hook.

### With Codex

```bash
npx tokenrails init --codex   # adds .tokenrails.json, the skill in .agents/skills, a note in AGENTS.md and the hooks in .codex/hooks.json
```

Codex reads the same skill (the AGENTS.md note tells it to read the system with `tokenrails brief` before UI work), and after every edit (`apply_patch`) the hook checks the files the patch wrote and sends findings back to the agent, as in Claude Code. Before Codex ends its turn, a Stop hook checks the files it wrote once more and sends it back if any is still off the system. Codex runs a project's hooks only once you trust the project and approve them: start `codex` in the project and run `/hooks`. Using both? Run `init` and `init --codex`.

**Tried in real Codex runs** (the codex-cli that ships with the ChatGPT app, 0.179; the demo's pricing-section task; default settings). It took seven runs and fixes to get there (Codex took the hook's exit code for a failed edit, stopped to ask, or ended its turn with findings open), all in this release. In the last run Codex read the system with `tokenrails brief`, added the four tokens the task needed and the system lacked (two durations, a hover shadow, a focus ring) with `tokenrails add` and a usage note each, fixed the 3 values the hook caught in the same turn, and finished with a clean check. That is one run, not a benchmark yet.

### In a project that is already off the system

The edit hook, the Stop hook and `check --changed` report only the lines that changed since the last commit (or since the pull request's base), so an agent that edits one line of an old file gets back the findings on that line, not every old one in the file. A new file, or a project without git, is checked whole. `npx tokenrails check` with no options still lists everything, to see how far the project is from the system.

### Changes to the system itself

An agent can quiet a finding by changing the system rather than the code: a new token, or a component guideline that now lists its own file as exempt. That is often right, but a person should see it. Before the agent finishes, the Stop hook lists every token and component guideline added, changed or removed since the last commit (`token added: --motion-fast 160ms (Hover.)`, `component changed: SegmentedControl (files): files now exempts src/components/SegmentedControl.tsx`), once per change; when files are still off the system, it asks the agent to list them in its final message too.

### From Claude Design to code

If you design in Claude with a Design System, Tokenrails reads that system's `tokens.json` as it is: names, values and usage notes. Copy it into the project the engineers code in (for example `design/tokens.json`) and run `npx tokenrails init`; the pages you designed are then coded against the same system, and every edit and pull request is checked against it.

Tokenrails can't run inside Claude itself (there is nothing to hook into), so it checks the code, not the design canvas. `npx tokenrails check` also reads a page's HTML, `<style>` blocks included, so you can measure an exported design before you hand it over.

**What we saw, honestly:** with a mature system (243 tokens, every one with a usage note), a page designed with it had no off-system values, and Claude Code (Sonnet) coded that page almost entirely on the system without Tokenrails too: 1 real issue (a component's height overridden on mobile) against 0 with it. One run each. The difference shows up where there is no design to copy: small changes months later, other people and other agents, and token renames that leave old names behind.

### In pull requests: GitHub Action

The hook keeps Claude on the system while it writes. The Action checks every pull request, whoever or whatever wrote it: a person, Claude, Codex, Cursor or Copilot. Each finding shows as an error on its line of the diff, and the check fails until it is fixed.

```yaml
# .github/workflows/tokenrails.yml
name: Tokenrails
on: pull_request
jobs:
  design-system:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: iakbasak/tokenrails@v0.11.0
```

It checks only the stylesheets and components the pull request changes, so an older codebase can adopt it without fixing everything first. When the pull request changes the design system itself (a token added, changed or removed, or a component guideline that now exempts a file), the run lists each change as a notice, so a reviewer sees it even when every check passes.

Its inputs:

- `all-files: 'true'`: check every file, not only the changed ones.
- `sarif: 'true'`: also send the findings to GitHub code scanning (the Security tab), which tracks them over time. The job needs `permissions: security-events: write`.
- `working-directory`: the folder with `.tokenrails.json`, in a monorepo.
- `version`: the Tokenrails release to run. By default the project's own, when `node_modules` has it, and otherwise the release the Action pins.

The same works anywhere: `npx tokenrails check --changed origin/main` checks only the files changed since a branch, and `--sarif tokenrails.sarif` writes SARIF for other CI systems.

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
- `include` / `exclude`: folders to check, and files or folders to skip (generated token CSS, vendor styles, shadcn/ui's components).
- `runtime`: custom properties set from data at runtime, which aren't tokens.
- `components`: your component guidelines, `design/components.json` by default. See [Component guidelines](#component-guidelines).
- `off`: rule ids to switch off.
- `css`: the CSS custom properties compiled from `tokens.json`, such as `src/styles/tokens.css`. `tokenrails build` writes it, the hook rebuilds it whenever the agent changes the token file, and it is never checked. Without it, agents add a token twice, by hand, to the JSON and to the CSS. Single-theme JSON token files only: a themed system keeps its own build.
- `decisions`: what the agent does when the work needs a value, component or variant the system doesn't have. `"ask"` (the default) has it ask: use the nearest token or existing component, or add a new one. `"auto"` (autopilot) has it decide on its own: what the system has when its usage note fits, otherwise a new token, variant or component added to the system with its usage note or guideline. It lists every such decision at the end, so you can review them. `npx tokenrails init --autopilot` turns it on. Either way the raw value never lands in the code.

## Component guidelines

Tokens keep values on the system; components keep whole controls on it. List your components in `design/components.json` (or point `"components"` in `.tokenrails.json` elsewhere):

```json
{
  "Button": {
    "usage": "Every action: submit, confirm, open a dialog. Links that go somewhere are <Link>.",
    "import": "@/components/Button",
    "files": ["src/components/Button.tsx"],
    "replaces": ["button"],
    "props": { "variant": ["primary", "secondary", "ghost"], "size": ["sm", "md"] },
    "locked": ["background", "color", "padding", "border-radius"],
    "example": "<Button variant=\"primary\" onClick={save}>Save</Button>"
  },
  "Card": {
    "usage": "A group of related content on a page.",
    "class": "card",
    "modifiers": ["featured"],
    "locked": ["padding", "border-radius", "background", "box-shadow"]
  }
}
```

- The key is the component's tag (`<Button>`). For a component that is a CSS class, give `class` instead.
- `usage`: when to use it. The agent chooses components by this note, as it chooses tokens.
- `import`: where it comes from, so the fix says what to import.
- `files`: the component's own files, where it is defined. Its rules don't apply there.
- `replaces`: HTML elements the component stands for. A hand-written `<button>` is reported; for a CSS component, a `<button>` without its class.
- `parts`: HTML elements that belong to this component when they sit inside it, such as a segmented control's or a menu's `<button>`s (`"parts": ["button"]`). They are not reported as copies of Button. An element carrying a BEM part of a component's class (`seg__item`) is left alone too.
- `props` / `modifiers`: the variants it has. `variant="danger"` or `card--pro` is a new variant: add it to the guideline first.
- `example`: one line that uses it as the system intends. The brief and every finding about the component show it, so the agent copies a correct use instead of guessing one.
- `locked`: CSS properties the component owns. A page that sets them on the component (`<Card className="p-8">`, `style={{ padding: 32 }}`, `.pricing .card { padding: … }`) makes a one-off version of it. A look-alike class such as `.pricing-card` that sets them is a new card written next to the old one.

`npx tokenrails components` lists them and any without a usage note. Every field is optional: start with `replaces` and `locked` for the two or three components agents rebuild most.

## What it reads

| Source                   | File                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| Claude Design System     | `tokens.json` with `name`, `value` and `usage` per token                                               |
| W3C Design Tokens (DTCG) | JSON with `$value` and `$description`: the stable 2025.10 format, and older files with CSS strings     |
| CSS custom properties    | `--name: value;`, with a `/* usage */` comment on the line above or after it (Primer's format)         |
| Tailwind v4 theme        | the CSS file with your `@theme { --color-*: …; --spacing-*: … }` block, OKLCH colours included         |
| shadcn/ui                | the theme CSS its `components.json` names, and its components as drafted guidelines                    |
| Tailwind v3 config       | `tailwind.config.js` (`.cjs`, `.mjs`, `.ts`): `theme` and `theme.extend`, with comments as usage notes |
| Figma variables          | planned                                                                                                |

**Design Tokens 2025.10.** Every value type of the [format](https://www.designtokens.org/tr/2025.10/format/) is read, with aliases, `$ref` within the file, `$extends` and `$root` (`color.accent.$root` is `--color-accent`), and `tokenrails add` writes the same objects back. Not supported:

- [Resolver](https://www.designtokens.org/tr/2025.10/resolver/) files, which combine token files into themes, and a `$ref` to another file. Point `tokens` at one token file.
- `$deprecated`: a deprecated token is offered like any other.
- What CSS can't hold in one value: a typography token is a `font` shorthand, with its letter spacing in the usage note; a custom dash pattern is `dashed`; a gradient is its colour stops, to use in `linear-gradient()`.
- Validation: tokenrails reads the file, and does not check it against the specification.

## Rules

| Rule                                      | Catches                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `raw-values`                              | Hex and colour functions (including `color-mix()`), named colours, px/rem/em/ms/deg and other units, raw font weights, opacities, z-indexes                                                                                                                                                                                                                                                                                   |
| `local-tokens`                            | Custom properties outside the token file that hold a raw value, such as `--motion-fast: 120ms` or `--hover: color-mix(…)`: a token made up on the spot. Ones built only from tokens (`--gap: var(--space-2)`) are fine                                                                                                                                                                                                        |
| `undefined-variable`                      | `var(--x)` where `--x` is neither a token, a custom property the file sets, nor listed in `runtime`                                                                                                                                                                                                                                                                                                                           |
| `markup-values`                           | Hand-written values in components (`.tsx`, `.jsx`, `.html`, `.vue`, `.svelte`, `.astro`): Tailwind arbitrary classes such as `bg-[#3b3fd8]`, `p-[16px]`, `text-[13px]`, inline styles such as `style={{ color: '#fff' }}` or `style={{ padding: 16 }}`, and Tailwind's default palette (`bg-red-500`) when your system doesn't name that colour, and with a Tailwind v3 spacing scale of your own, classes outside it (`p-5`) |
| `css-in-js`                               | The stylesheet rules inside styled-components, Emotion and Linaria templates (`styled.div\`…\``, `css\`…\``), in `.tsx`, `.jsx`, `.ts`and`.js`                                                                                                                                                                                                                                                                                |
| `object-styles`                           | Style objects in JavaScript: React Native `StyleSheet.create`, MUI `sx` and `makeStyles`, a `styles` or `CSSProperties` object, and object syntax in styled-components and Emotion. `{ padding: 16 }` is 16px                                                                                                                                                                                                                 |
| `component-reuse`                         | A hand-written element where a component exists (`<button>` instead of `<Button>`), and look-alike classes (`.pricing-card`) that re-create a component                                                                                                                                                                                                                                                                       |
| `component-variants`                      | Prop values and modifiers the component's guideline doesn't list (`<Button variant="danger">`, `card--pro`)                                                                                                                                                                                                                                                                                                                   |
| `component-overrides`                     | Classes, inline styles and stylesheet rules that set what a component owns, such as a card's padding, outside the component                                                                                                                                                                                                                                                                                                   |
| `component-registry`                      | A new component in the system's component folder that `design/components.json` doesn't list. When it looks like one the system has (a `CustomDialog` where `Modal` exists, by name or by the element it renders), the finding names that one, with its usage note and props                                                                                                                                                   |
| `missing-usage` (via `tokenrails tokens`) | Tokens without a usage note, and colour tokens a shade apart that an agent can't tell apart                                                                                                                                                                                                                                                                                                                                   |

Allowed literals: `0`, percentages, `fr`, viewport units, unitless multipliers in `calc()`, breakpoints in `@media` and `@container`, anything inside `url()`, and the 1px of a visually-hidden class.

### Which token it suggests

- **The same value, however it is written.** `#fff`, `#FFFFFF`, `white` and `rgb(255 255 255)` are one colour; `1rem` is `16px`; `0.15s` is `150ms`. A token matches in any of its themes, so a dark-mode `#1c1410` finds `--surface`.
- **From the family the property needs.** `16px` in `padding` is a space token, in `font-size` a text token.
- **The nearest, when nothing matches exactly**, and it says so. A colour a shade off a token (`#7a3e1e` for `#7a3e1d`), or a size within 1px of one, gets that token. A size between two tokens gets both (`var(--space-2) or var(--space-3)`), and the agent picks by their usage notes.
- **Nothing, rather than a guess**, for a colour that is simply different or a size outside the scale. The agent then picks a token by its usage note, or adds one.

### Scenario tests

[`tests/scenarios`](tests/scenarios) holds nine small projects (plain CSS, a Design Tokens 2025.10 file, Tailwind v3, Tailwind v4, styled-components, light and dark themes, a legacy SCSS project, Primer's tokens and a shadcn/ui app as they ship), each with values planted on marked lines. The test suite scores them on every change and [`RESULTS.md`](tests/scenarios/RESULTS.md) keeps the score: what is reported with the right fix, without one, missed, or reported when it shouldn't be.

## See the difference

[`examples/demo`](examples/demo) is a small app with a design system and one task for an agent: build a pricing section with hover, focus, disabled and sale states. We gave the same task to Claude Opus 5.5 in Claude Code three times without Tokenrails and three times with it, with no steering:

| Run | Without Tokenrails      | With Tokenrails |
| --- | ----------------------- | --------------- |
| 1   | 5 values off the system | 0               |
| 2   | 2                       | 0               |
| 3   | 4                       | 0               |

Without Tokenrails the agent hand-wrote durations, sizes and hover colours, once in a private `:root` block of its own. With Tokenrails it added the missing tokens to `design/tokens.json`, each with a usage note, and then used them.

| Without Tokenrails (run 1)                                                | With Tokenrails (run 3)                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| ![Pricing section built without Tokenrails](docs/images/demo-without.png) | ![Pricing section built with Tokenrails](docs/images/demo-with.png) |

The screenshots are the agents' code as written, shown in the Yearly state. The demo's README has the steps to run it yourself.

### On a full-size system, and what it costs

[`examples/large`](examples/large) has 119 tokens and 36 components. The task is a new Media page: an image uploader with progress, a grid or list, search, an empty state and a dialog with a table. We ran it 8 times without Tokenrails and 8 times with it (autopilot, `tokenrails brief`), with Claude Opus 5.5 in Claude Code:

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

Without Tokenrails every run hand-wrote an `<input>` where `Input` exists, some a `<button>` or a copy of `Link`, with raw sizes such as 240px and 400px; one added an unregistered Dropzone. With Tokenrails every run was clean, and none loosened `.tokenrails.json`. Details: [`examples/large/RESULTS-sonnet-windows.md`](examples/large/RESULTS-sonnet-windows.md). It read more tokens, most of them cheap cache reads, and wrote fewer, so cost came out about even again.

### On a design system we didn't write: Primer

The runs above use systems we wrote. [`examples/primer`](examples/primer) is an app on [Primer](https://primer.style), GitHub's design system, as it ships: 1,186 tokens with Primer's own notes, and Primer React with its own docs for agents. The task is a Releases page. The plan was committed before any run ([`PROTOCOL.md`](examples/primer/PROTOCOL.md)), and off-system values were counted with Primer's own linter, `@primer/stylelint-config`, so the measure isn't ours. Claude Sonnet, 5 runs each:

|                                        | Without Tokenrails | With Tokenrails |
| -------------------------------------- | ------------------ | --------------- |
| Primer's linter, findings              | 6                  | 5               |
| `tokenrails check`, runs with findings | 4 of 5 (7 in all)  | 0 of 5          |
| Cost per page, mean                    | $0.38              | $0.34           |
| Blind score, fit / polish (1–5)        | 4.0 / 3.2          | 4.2 / 3.4       |

On Primer the agent kept to the tokens without help: both arms wrote colours, spaces and type from Primer's variables, and Primer's linter found the same one pattern in each run. The difference was components: four of five runs without Tokenrails hand-wrote a `<button>` where Primer's `Button` exists, and one a `<table>` where `DataTable` exists. No run with Tokenrails did. Cost and the look of the page came out about the same. Every run, finding and screenshot: [`examples/primer/results/RESULTS.md`](examples/primer/results/RESULTS.md).

So on a mature, well-documented system, expect Tokenrails to matter most for components; on a younger system with fewer notes, for values too.

## Architecture

Three layers, each a set of small modules, so a new source, rule or agent never touches the core:

- **Adapters** (`src/adapters`) read tokens from a source into one model.
- **Rules** (`src/rules`) check stylesheets and components against that model and your component guidelines.
- **Agent connections** (`plugins/tokenrails`, `tokenrails init`) put the rules in front of the agent: a Claude Code plugin with a skill and a `PostToolUse` hook today, Cursor and Codex rule files next. CI works everywhere.

## Roadmap

1. **v1, the contract in code:** Tailwind v3 config (done), component guideline checks (done), a generated living style guide, publishing to npm (done) and the Claude Code plugin marketplace (plugin ready).
2. **v1.x, first mobile platform:** React Native (`StyleSheet.create` and style props), reusing the component checks.
3. **v2, closer to the source:** Figma variables, a brand-specific starter set for teams with no system yet, Cursor and Codex. Native mobile: SwiftUI (`.padding(16)`, `Color(red:…)`) and Jetpack Compose (`16.dp`, `Color(0xFF…)`), with suggestions in each platform's own token names (`Spacing.md`, `AppTheme.spacing.md`) from the same token file. Flutter after that.
4. **v3, team visibility:** adherence over time ("94% → 98% on system this month") and a team view.

## Where it comes from

Tokenrails grew out of [Personalised Banner Engine](https://github.com/iakbasak/personalized-banner-engine), whose design system, Mavera, is enforced the same way: 241 tokens with usage notes, a build that fails on any raw value, and an agent that had to stay on the system to build it. Mavera is the first project Tokenrails checks.

## Licence

[MIT](LICENSE) © Ilhan Akbasak
