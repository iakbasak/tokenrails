[← Tokenrails](../README.md)

# Setup

The [README](../README.md#start-in-five-minutes) has the short version. This page has every setup, option and command.

- [Token files it reads](#token-files-it-reads)
- [No token file yet](#no-token-file-yet)
- [shadcn/ui](#shadcnui)
- [Tailwind v3](#tailwind-v3)
- [As a Claude Code plugin](#as-a-claude-code-plugin)
- [With Codex](#with-codex)
- [In a project that is already off the system](#in-a-project-that-is-already-off-the-system)
- [Changes to the system itself](#changes-to-the-system-itself)
- [From Claude Design to code](#from-claude-design-to-code)
- [Options in `.tokenrails.json`](#options-in-tokenrailsjson)
- [Commands](#commands)

## Token files it reads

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

## No token file yet

Most projects have their design values scattered through CSS rather than in a token file. `npx tokenrails draft` reads your stylesheets and drafts one, `design/tokens.json`:

- every colour, space, radius, font size, weight, shadow, duration, z-index and opacity used at least twice becomes a token named by its family and value (`space-16`, `color-3b3fd8`);
- `16px` and `1rem`, `#fff` and `#FFFFFF` count as one value;
- custom properties your stylesheets already define keep their names, so `var(--brand)` goes on working;
- each token gets a draft note that says where it is used today (`Draft: colour used 12 times (.btn background, .link color, …)`).

Values used once are left out: they are the one-offs `check` then asks you to replace (`--min 1` keeps them). It never overwrites a token file; with one in place it writes `tokens.draft.json` next to it.

The draft is a start, not a design system. Rename the tokens for their roles and rewrite each note as when to use it, since agents choose tokens by those notes. Claude can do the first pass: _"Rewrite the Draft notes in design/tokens.json from how the tokens are used."_

The draft is JSON, and a page can't read JSON. Name a stylesheet in `.tokenrails.json` (`"css": "src/styles/tokens.css"`), run `npx tokenrails build` to write it, and import it in your app. Until then a `var(--space-16)` that `check` suggests names nothing on the page.

## shadcn/ui

In a project set up with shadcn/ui, `init` reads shadcn's own `components.json`:

- the theme stylesheet it names (`src/index.css`, `app/globals.css`) is the token file, OKLCH colours and `.dark` included;
- a guideline is drafted for each component shadcn added (`design/components.json`): its import, its `cva()` variants and the element it replaces, so a hand-written `<button>` is reported where `Button` exists;
- the components folder is shadcn's own code, so it isn't checked.

`bg-white` becomes `bg-background`, `text-[#737373]` becomes `text-muted-foreground`. Rewrite the drafted usage notes for your app when you can: agents choose by them.

## Tailwind v3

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

## As a Claude Code plugin

The plugin brings the skill and the hook to every project you open in Claude Code, so `init` only has to add the config:

```
/plugin install tokenrails --marketplace iakbasak/tokenrails
```

```bash
npx tokenrails init --plugin   # adds .tokenrails.json only
```

In projects without `.tokenrails.json` the plugin's hook does nothing. It uses the project's own Tokenrails, or the release it pins through `npx`. See [plugins/tokenrails](../plugins/tokenrails/README.md).

In Anthropic's plugin directory, Tokenrails is listed as the skill alone ([plugins/tokenrails-directory](../plugins/tokenrails-directory/README.md)): the directory takes hooks only from verified publishers. There, `npx tokenrails init` in the project adds the hook.

## With Codex

```bash
npx tokenrails init --codex   # adds .tokenrails.json, the skill in .agents/skills, a note in AGENTS.md and the hooks in .codex/hooks.json
```

Codex reads the same skill (the AGENTS.md note tells it to read the system with `tokenrails brief` before UI work), and after every edit (`apply_patch`) the hook checks the files the patch wrote and sends findings back to the agent, as in Claude Code. Before Codex ends its turn, a Stop hook checks the files it wrote once more and sends it back if any is still off the system. Codex runs a project's hooks only once you trust the project and approve them: start `codex` in the project and run `/hooks`. Using both? Run `init` and `init --codex`.

**Tried in real Codex runs** (the codex-cli that ships with the ChatGPT app, 0.179; the demo's pricing-section task; default settings). It took seven runs and fixes to get there (Codex took the hook's exit code for a failed edit, stopped to ask, or ended its turn with findings open). In the last run Codex read the system with `tokenrails brief`, added the four tokens the task needed and the system lacked (two durations, a hover shadow, a focus ring) with `tokenrails add` and a usage note each, fixed the 3 values the hook caught in the same turn, and finished with a clean check. That is one run, not a benchmark yet.

## In a project that is already off the system

The edit hook, the Stop hook and `check --changed` report only the lines that changed since the last commit (or since the pull request's base), so an agent that edits one line of an old file gets back the findings on that line, not every old one in the file. A new file, or a project without git, is checked whole. `npx tokenrails check` with no options still lists everything, to see how far the project is from the system.

## Changes to the system itself

An agent can quiet a finding by changing the system rather than the code: a new token, or a component guideline that now lists its own file as exempt. That is often right, but a person should see it. Before the agent finishes, the Stop hook lists every token and component guideline added, changed or removed since the last commit (`token added: --motion-fast 160ms (Hover.)`, `component changed: SegmentedControl (files): files now exempts src/components/SegmentedControl.tsx`), once per change; when files are still off the system, it asks the agent to list them in its final message too.

## From Claude Design to code

If you design in Claude with a Design System, Tokenrails reads that system's `tokens.json` as it is: names, values and usage notes. Copy it into the project the engineers code in (for example `design/tokens.json`) and run `npx tokenrails init`; the pages you designed are then coded against the same system, and every edit and pull request is checked against it.

Tokenrails can't run inside Claude itself (there is nothing to hook into), so it checks the code, not the design canvas. `npx tokenrails check` also reads a page's HTML, `<style>` blocks included, so you can measure an exported design before you hand it over.

**What we saw, honestly:** with a mature system (243 tokens, every one with a usage note), a page designed with it had no off-system values, and Claude Code (Sonnet) coded that page almost entirely on the system without Tokenrails too: 1 real issue (a component's height overridden on mobile) against 0 with it. One run each. The difference shows up where there is no design to copy: small changes months later, other people and other agents, and token renames that leave old names behind.

## Options in `.tokenrails.json`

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
- `components`: your component guidelines, `design/components.json` by default. See [Component guidelines](components.md).
- `off`: rule ids to switch off.
- `css`: the CSS custom properties compiled from `tokens.json`, such as `src/styles/tokens.css`. `tokenrails build` writes it, the hook rebuilds it whenever the agent changes the token file, and it is never checked. Without it, agents add a token twice, by hand, to the JSON and to the CSS. Single-theme JSON token files only: a themed system keeps its own build.
- `decisions`: what the agent does when the work needs a value, component or variant the system doesn't have. `"ask"` (the default) has it ask: use the nearest token or existing component, or add a new one. `"auto"` (autopilot) has it decide on its own: what the system has when its usage note fits, otherwise a new token, variant or component added to the system with its usage note or guideline. It lists every such decision at the end, so you can review them. `npx tokenrails init --autopilot` turns it on. Either way the raw value never lands in the code.

## Commands

```bash
npx tokenrails init        # adds .tokenrails.json, the Claude Code skill and the hooks
npx tokenrails check       # checks every stylesheet and component
npx tokenrails tokens      # lists your tokens and any without a usage note
npx tokenrails components  # lists your component guidelines, if you have design/components.json
npx tokenrails brief       # the whole design system in one short read (the skill has the agent read this)
npx tokenrails draft       # no token file yet? drafts one from the values your stylesheets already use
npx tokenrails build       # compiles tokens.json to the CSS file "css" names
npx tokenrails add motion-fast 180ms "Hover and small state changes."   # adds a token the system lacks, with its usage note
```

pnpm, yarn and bun work the same way (`pnpm add -D tokenrails`, `pnpm exec tokenrails init`).

`add` won't hide a raw colour inside a composite token: `tokenrails add ring-focus "0 0 0 3px #c7d2fe"` asks for `var(--indigo-200)` when the system has that colour, and otherwise for the colour to be added as its own token first. A see-through shadow colour the system lacks, such as `rgba(0, 0, 0, 0.1)`, is allowed.
