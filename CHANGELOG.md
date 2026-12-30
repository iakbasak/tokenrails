# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.14.1] - 2026-12-30

### Changed

- The roadmap puts Cursor first and drops React Native, native mobile and the team view.

### Fixed

- CSS tokens written on one line (`:root { --space-6: 24px; --ink: #1c1c28; }`), minified or over several lines are read. Before, only a declaration alone on its line was, and a one-line file gave no tokens without a word. A token inside a comment is no longer read.
- `check` and `tokens` warn when the token file has no tokens.
- `tokenrails add` writes valid CSS when a block's last declaration has no semicolon.

## [0.14.0] - 2026-12-30

### Changed

- The README is a short page with a five-minute start; setup, component guidelines, rules, the GitHub Action, results and the roadmap moved to `docs/`.
- `tokenrails draft` says to compile the drafted tokens to a stylesheet and import it. Before, following a check's suggestions right after a draft gave the page `var(--…)` names that nothing defined.
- The skill no longer tells the agent not to look at Tokenrails itself, and says that its "don't ask" rules cover design choices only, never permission to run a command or change a file. The directory edition's README says that `npx` keeps the download in npm's cache.
- The directory edition of the plugin pins `npx tokenrails` to its release in the skill and README, and its README no longer asks for `tokenrails init`, `npm install` or the full plugin: it shows the `.tokenrails.json` to write instead. The directory's automatic scan held the first submission for a person's approval.

### Added

- `PRIVACY.md`: what Tokenrails reads, writes and sends (nothing; `npx` downloads it from the npm registry). The directory edition of the plugin links it as `privacyPolicyUrl`.
- `plugins/tokenrails-directory`: the edition submitted to Anthropic's plugin directory, which takes hooks and scripts only from Verified organizations. It is the skill alone; its Checking section tells Claude that without the project hook from `tokenrails init`, its final `tokenrails check` is the only check. `node scripts/directory-plugin.mjs` keeps it in step with the full plugin.

### Fixed

- Comments are not read as code: `// a <button> here` is no longer a hand-written button, nor a colour in a comment a hand-written colour.
- Inline styles written over several lines (`style={{` on a line of its own, as Prettier writes them), or with a template such as `` `${n}px` `` in them, are checked. Before, everything in them passed.
- A prop or class is reported on the component it belongs to. `<Button endContent={<Text type="supporting" />}>` no longer says that Button has no type "supporting", and an apostrophe in a comment or text inside a tag no longer makes the components after it part of that tag.
- Hand-written shadows and other multi-part values in Tailwind classes are caught (`shadow-[0_4px_12px_rgba(0,0,0,0.15)]`, `grid-cols-[200px_1fr]`).
- `tokenrails add` refuses to write into a token file inside `node_modules`, where the next install would drop the token, and says what to do instead.
- `check` says when files use StyleX, which Tokenrails doesn't read yet. Before, it reported them as using design-system tokens only.
- When a folder in `include` doesn't exist (a project without `src`), `check` and `draft` say which one and what to change, instead of `ENOENT … scandir`.

## [0.13.0] - 2026-12-24

### Added

- `tokenrails add` writes the stable Design Tokens format (2025.10) into a file that uses it: `#ff0000` as a colour object, `16px` as `{ value, unit }`, a shadow as its parts, `var(--accent)` as an alias. A value the format can't hold, such as `-0.01em`, is refused with the reason.
- `$ref` within the file, `$extends` and `$root` in Design Tokens files. `tokenrails tokens` lists references that lead nowhere, and `tokenrails build` leaves those out of the CSS with a comment.

### Fixed

- Design Tokens files in the stable 2025.10 format, where colours and sizes are objects, are read as CSS values. Before, the brief showed `[object Object]`, and a value that is a token was reported without naming it.
- Aliases in Design Tokens files (`{color.blue}`) are read as the value they end up as, in older files too.
- See-through colours match however they are written: `rgba(0, 0, 0, 0.5)`, `rgb(0 0 0 / 50%)` and `#00000080` are one colour, also inside a shadow.

## [0.12.0] - 2026-12-23

### Added

- Changes to the design system itself are shown. Before the agent finishes, the Stop hook lists the tokens and component guidelines added, changed or removed since the last commit, once each; on a pull request, `check --changed` and the Action list them as notices. In a real trial an agent quieted a warning by adding its own files to a component's `files`, and nothing said so.
- `tokenrails add` refuses a raw colour inside a composite value (`0 0 0 3px #c7d2fe`). When the system has the colour, or one a shade off, it gives the value with `var()`. When it doesn't, it asks for the colour to be added as its own token, with a usage note, first. See-through colours the system lacks, such as a shadow's `rgba(0, 0, 0, 0.1)`, are allowed. In a real Codex run an agent added a focus ring with a raw colour, which no check or rebrand would reach.
- `tokenrails add` refuses a copy of a token the system already has (the same value under a new name) and names that token.

### Fixed

- The Stop hook missed files in a project reached through a link, such as any temporary folder on macOS (`/var` is a link to `/private/var`): it compared the path the edit named with the real one.
- Every CSS colour name (`tomato`, `tan`, all 148) is reported where a colour goes, with the token it matches; before, only seven were. A name in another property (`animation-name: orange`) is left alone.
- No more false alarms for the text a `content` property shows (`content: "12px #fff"`), `@supports` conditions, or a zero in any unit (`0px`, `0rem`).

### Changed

- The edit hook, the Stop hook and `check --changed` report only findings on lines that changed since the last commit (or the pull request's base). In a real project an agent that changed one line of an old file got 25 old findings back with every edit. New files and projects without git are checked whole; a plain `tokenrails check` still lists everything.

## [0.11.0] - 2026-12-19

### Added

- `font-family` written by hand is reported when the system has font tokens, with the matching token or the list of the system's fonts.
- Components can list `parts`: elements that are theirs inside them, such as a segmented control's buttons.

### Fixed

- A `<button>` that is part of another component (it carries its class, as `seg__item`, or sits in a component that lists it in `parts`) is no longer reported as a hand-written Button. In a real trial this false alarm cost the agent 15 extra turns.
- `<style>` blocks in HTML pages and Vue, Svelte and Astro components are checked like stylesheets. Before, only inline `style=""` values were seen, so a page such as a Claude Design artifact could hold raw colours and sizes unreported.

## [0.10.1] - 2026-12-19

### Added

- Claude Code gets the Stop hook too (`init` and the plugin): before Claude finishes, the files it changed are checked once more. In a real recording Claude wrote CSS with `cat >>`, which no Edit hook sees.
- `check --stop` also checks every stylesheet and component that `git status` shows changed, not only the ones the edit hook saw.

### Fixed

- `tokenrails add` says to rebuild the compiled stylesheet when `.tokenrails.json` names no `css`; the demo now names it. In the recording the new tokens never reached `tokens.css`, so the hover lift did nothing.
- The skill asks the agent to write styles with the edit tools, not shell commands.

## [0.10.0] - 2026-12-19

### Added

- `tokenrails add <name> <value> "<usage>"`: adds a token the system lacks to the token file in its own format (Claude Design System JSON, DTCG, CSS custom properties) and rebuilds the compiled CSS. In real Codex runs the agent's hand edit of the token file failed, or it left the gap to the person.
- A finding with no token to suggest says why: the system has no token of that kind (no durations), the few it has to choose from (its shadows), or none near the value. `-4px` suggests `calc(-1 * var(--space-1))`.
- `check --stop` and a Stop hook from `init --codex`: when the agent wants to end its turn and a file it wrote this session is still off the system, it is sent back once with the lines to fix (`{"decision":"block"}`). In a real Codex run the agent saw the findings and still ended its turn with them unfixed.

### Changed

- The skill and the `AGENTS.md` note say that a task asking for a feature (hover states, an animation) is not asking for a value: the agent uses existing tokens, adds what's missing, lists it and goes on. Only a value the person named goes to them. In a real Codex run the agent read the task's "smooth animation" as a named value and stopped to ask before writing anything. `init --codex` now updates an earlier Tokenrails note in `AGENTS.md`.
- The hook's advice in the default ask mode: existing tokens first; where the system has no token for a value the agent chose, it adds one with a usage note and lists it at the end; it asks only about a value the person named. Codex had read "ask them" as the thing to do.

### Fixed

- Codex: findings go back as `additionalContext` (exit 0, JSON on stdout) instead of exit code 2. Codex turns exit 2 into a failed tool call, and in two real runs the agent took its edit for rejected and ended the turn with the findings unfixed (Codex source: `codex-rs/core/src/tools/registry.rs`). Claude Code is unchanged.
- The skill and `brief` say to open the token file before adding a token: in a real Codex run the agent wrote its patch from the shortened lines `brief` prints, the patch didn't match the file, and it stopped.
- `brief` says how decisions go in both modes. In ask mode (the default) it says to add what the task needs with a usage note and go on, and to ask only about an exact value the person asked for. In a real Codex run the agent didn't find `.tokenrails.json` (its file search skips dot files) and stopped to ask before writing anything.
- Codex, found in a real Codex run: the hook's report now opens by saying the edit was saved and its lines should be fixed in the same turn (Codex took exit code 2 for a rejected edit and stopped), and `init --codex` adds a short note to `AGENTS.md` so Codex runs `tokenrails brief` before UI work (it had styled a page without reading the system).

## [0.9.0] - 2026-12-19

### Added

- Codex support: `tokenrails init --codex` adds the skill to `.agents/skills` and a PostToolUse hook to `.codex/hooks.json`. `check --hook` reads Codex's `apply_patch` events and checks every file the patch added, changed or moved.
- shadcn/ui: in a shadcn project `init` takes the token file from shadcn's `components.json`, drafts `design/components.json` from the components shadcn added (import, `cva()` variants, the element each replaces) and leaves that folder unchecked. Scenario `tests/scenarios/shadcn` (real shadcn theme and components): 6 of 13 right before, 13 of 13 after.
- OKLCH colours (Tailwind v4, shadcn/ui) are compared as the sRGB they are, so `#fff` and `bg-white` find `oklch(1 0 0)`.
- `bg-white`, `text-black` and the like are reported in a system with colours of its own, with the token to use.
- `exclude` takes folders, not only files.
- `tokenrails draft`: for a project with no token file, drafts `design/tokens.json` from the values its stylesheets use at least twice (colours, spaces, radii, font sizes, weights, shadows, durations, z-indexes, opacities), named by family and value, with a draft note on where each is used. Custom properties the project defines keep their names. Never overwrites a token file. `init` points to it when there is no token file.

### Fixed

- Design systems that ship CSS the way Primer does work out of the box (tried on Primer Primitives 11.10.1, scenario `tests/scenarios/primer`, 8 of 14 right before, 14 of 14 after):
  - a usage note after the declaration on the same line, `--space-sm: 0.5rem; /** Default spacing … */`, is read;
  - a name declared again (a theme repeated under a media query) keeps its first value;
  - an alias, `--text-body-size-medium: var(--base-text-size-sm)`, takes the value it resolves to, so 14px finds it;
  - suggestions find tokens named in a system's own way (`borderRadius-medium`, `zIndex-modal`), prefer tokens with a usage note, and for colours the one named for the property (`fgColor-default` for `color`, `bgColor-default` for `background`), not a side palette such as `color-ansi-*` or a component's own token;
  - `brief` folds a large system's tokens without usage notes into one line a group (`--button-* 68 more without usage notes`), so Primer's 1,186 tokens make a 9k-token brief, not one with every per-component token.

## [0.8.0] - 2026-12-18

### Fixed

- `component-reuse` leaves inputs nobody sees alone: `<input type="hidden">`, and a file picker hidden with `hidden`, `sr-only`, `visually-hidden` or `display: none`, which a drop area or upload button opens. Agents had wrapped it in `<Input type="file" hidden>` to pass the check.
- Windows: `init` also allows `PowerShell(npx tokenrails:*)` and `PowerShell(tokenrails:*)`. Claude Code runs commands through PowerShell there, so the agent was refused `tokenrails brief` and `check` and started without reading the system.
- Windows: the plugin's hook is a Node script that Claude Code starts with `node` directly (`hooks/check.mjs`, exec form). The shell script it replaces needed Git Bash.

### Added

- `example` in a component's guideline: one line that uses it as intended, shown in `tokenrails brief` and in every finding about the component.
- GitHub Action (`uses: iakbasak/tokenrails@main`): checks the stylesheets and components a pull request changes, shows each finding on its line of the diff and fails the check; `all-files`, `sarif` (GitHub code scanning), `working-directory` and `version` inputs.
- `tokenrails check --changed <ref>`: only the files changed since a git ref. `--format github`: findings as GitHub Actions annotations. `--sarif <file>`: findings as SARIF 2.1.0.

## [0.7.0] - 2026-12-18

### Added

- In a hook, editing a shared component's own files (listed under `files` in the guidelines) brings a notice, once per component per session: it names the files that use the component, and says to add a variant or build on it from outside unless the person asked to change that component.
- `component-registry` rule: a new component in the system's component folder that the guidelines don't list is reported. When it looks like one the system has, by name (`CustomDialog`, `PrimaryButton`, common aliases such as dropdown or snackbar) or by the element it renders, the finding names that one to use instead.
- Component findings carry the component's usage note, variants and the props its source declares, so the agent can use it without opening its source.

### Fixed

- On Windows, `exclude`, `tokens` and `css` paths matched nothing, because file paths there use backslashes: the compiled token CSS and excluded files were checked, with dozens of false findings. Paths are now compared with forward slashes, and written as `./src/x.css` or `src\\x.css` they match too. CI runs the tests on Windows.
- On Windows, findings now name files with forward slashes, and the hook also finds the edited file when Windows names a folder by its short 8.3 name (`RUNNER~1`).

## [0.6.0] - 2026-12-18

### Added

- `tokenrails brief`: every token with its value and usage note and every component with its import, variants and owned properties, in one short read. The skill has the agent read it instead of the token file, the guidelines and each component's source.
- `examples/large`: a full-size design system (119 tokens, 36 components) and a new-page task, for measuring what an agent reads and spends.
- `tokenrails build` and `"css"` in `.tokenrails.json`: the token file compiles to CSS custom properties, and the hook rebuilds them when the agent edits the token file, so it no longer edits the compiled CSS by hand.
- `init` allows `npx tokenrails` in `.claude/settings.json`, so the agent's check isn't stopped at a permission prompt.
- Autopilot: `"decisions": "auto"` in `.tokenrails.json` (or `tokenrails init --autopilot`) lets the agent settle values, components and variants the system lacks without asking, using what fits by its usage note or adding the missing piece to the system first, and listing each decision at the end. The default, `"ask"`, has it ask the person.

### Changed

- A shorter skill (about half the length) that costs fewer turns: read the system in one go, no `--help`, no check after every edit (the hook does that), one check at the end, a short component entry instead of a long guideline document, token files edited directly rather than through scripts. Measured on the demo, Tokenrails runs took 16 to 17 turns against 6 without it; 5 to 6 of them were denied permission prompts.

### Fixed

- component-reuse no longer flags a design system's own components for building on the elements other components replace (an IconButton rendering a `<button>`, a Checkbox an `<input>`).
- The nearest-token suggestion no longer names a neighbour of a different kind: 20px between radius tokens of 12px and 999px suggests only 12px.

## [0.5.1] - 2026-12-18

### Fixed

- `css-in-js` reads styled components with TypeScript type arguments (`styled.article<{ $error: boolean }>`, `styled(Button)<Props>`, `.attrs<Props>()`), which it skipped entirely, and string constants a template interpolates (`const LIFT = 'translateY(-2px)'` used as `${LIFT}`). Found in an agent trial: every card the agents wrote used the first pattern.
- A missing token file is a one-line message that says what to do, not a stack trace.

## [0.5.0] - 2026-12-18

### Added

- `object-styles` rule: style objects in JavaScript (React Native `StyleSheet.create`, MUI `sx` and `makeStyles`, Emotion and styled-components object syntax, a `styles` or `CSSProperties` object), with bare numbers in sizing properties read as pixels. Other objects are left alone.
- With a Tailwind v3 config whose `theme.spacing` replaces Tailwind's scale, spacing classes outside it (`p-5`) are reported, with the tokens around them as the fix.
- Claude Code plugin in `plugins/tokenrails`, with a marketplace in `.claude-plugin/marketplace.json`: `/plugin install tokenrails --marketplace iakbasak/tokenrails`. It brings the skill and a `PostToolUse` hook that checks each edited stylesheet and component, does nothing in projects without `.tokenrails.json`, and steps aside when the project already has the hook from `init`.
- `tokenrails init --plugin`: adds `.tokenrails.json` only, for projects that use the plugin.
- `css-in-js` rule: the stylesheet rules run inside styled-components, Emotion and Linaria templates, in `.tsx`, `.jsx`, `.ts` and `.js` files.
- Suggestions for values no token has exactly: the token a colour is a shade off, a size within 1px of a token, or the two tokens a size falls between, marked as nearest so the agent checks their usage notes. Nothing for a different colour or a size outside the scale.
- Inline styles with bare numbers (`style={{ padding: 16 }}`, which React reads as 16px) and Tailwind's default palette (`bg-red-500`) when the system doesn't name that colour are reported.
- `tokenrails tokens` lists colour tokens a shade apart.
- Scenario tests in `tests/scenarios`: six stacks with planted values, scored in `RESULTS.md` on every run.

### Changed

- The skill moved from `skill/SKILL.md` to `plugins/tokenrails/skills/tokenrails/SKILL.md`, where the plugin and `init` both read it.

### Fixed

- The hook compares real paths, so it no longer skips every file when the project's path goes through a symlink (on macOS, `/var` is `/private/var`).
- Values that mean the same match their token: `#fff`, `white` and `rgb(255 255 255)` are `#ffffff`, `1rem` is `16px`, `0.15s` is `150ms`, `bold` is `700`, and a token matches in any of its themes (dark mode).
- A whole value that is a token, such as a box shadow, is one finding with that token, not one per number in it.
- `z-index` values from 10 to 19 and 100 to 199 were not reported, and `font-weight: bold` was not either.
- A custom property made up outside the token file is only offered a token from its own family: `--text-lead: 16px` gets `text-md`, never `space-4`, and `--on-brand: #fff` gets `on-brand`, not `surface`. With no clear match, no suggestion.
- The 1px and -1px of a visually-hidden (`.sr-only`) class are no longer reported, so an agent doesn't delete the screen-reader text to pass the check.
- The hook now skips the files a full `tokenrails check` skips: files in `exclude` (such as a generated `tokens.css`), files outside `include`, and the token file. Before, an agent that edited an excluded file got dozens of false findings.

## [0.4.0] - 2026-12-17

### Added

- Component guidelines in `design/components.json` (or the file `"components"` names in `.tokenrails.json`): for each component, its usage note, import, own files, the elements it replaces, its variants (`props`, or `modifiers` for a CSS class) and the CSS properties it owns (`locked`).
- `component-reuse` rule: a hand-written `<button>` where `<Button>` exists, or a `<button>` without the `button` class; and a look-alike class such as `.pricing-card` that sets what the card owns.
- `component-variants` rule: a prop value or modifier the guideline doesn't list, such as `<Button variant="danger">` or `card--pro`.
- `component-overrides` rule: a page setting what a component owns, in a class (`<Card className="p-8">`), an inline style or a stylesheet (`.pricing .card { padding: … }`), with the component's own props or modifiers as the fix.
- `tokenrails components`: lists the guidelines and any without a usage note.

### Changed

- Findings in a file are listed in line order.
- The check's summary counts values off the system and components used off their guidelines separately.

## [0.3.0] - 2026-12-17

### Added

- Tailwind v3 adapter: point `tokens` at `tailwind.config.js` (`.cjs`, `.mjs`, `.ts`). Reads `theme` and `theme.extend` (colours, spacing, radius, type, shadows, z-indexes, opacities, durations), with the comment above or beside a value as its usage note. Components get v3 utilities (`bg-primary-600`, `p-4`, `rounded-lg`), stylesheets get `theme('colors.primary.DEFAULT')`, and inline styles get the class.
- `init` points `.tokenrails.json` at the Tailwind config when the project has one and no `design/tokens.json`.

- `local-tokens` rule: a custom property outside the token file that holds a raw value (`--motion-fast: 120ms`) is a token made up on the spot, and is reported. In the demo, an agent without Tokenrails did exactly this, and every `var(--motion-fast)` passed.
- `raw-values` reports `color-mix()`: a colour mixed from tokens is still a new colour.
- Ready for npm: `npm install --save-dev tokenrails`. The package ships the CLI, the skill and this changelog.

### Changed

- `examples/demo`: the task is now a pricing section with interaction states, a sale price and motion. The single pricing card was too easy to show a difference: in a first run with Claude Opus 5.5 both sides stayed on the system.
- `examples/demo`: spacing tokens say where they go (title to control, price to note, tag beside its text, below a card's last button), and `.card__title` has no browser margin.
- README: before-and-after results and screenshots.
- Roadmap: React Native after v1; SwiftUI and Jetpack Compose in v2, Flutter after.
- `init` writes `npx tokenrails check --hook` when Tokenrails is installed in the project. Run through `npx tokenrails init`, it used to write `tokenrails check --hook`, which the hook could not find.
- `npm run build` clears `dist` first, so a removed source file is not published.
- `undefined-variable` no longer accepts `var(--color-primary)` for a Tailwind v3 token, since v3 tokens are not CSS variables.

## [0.2.0] - 2026-12-17

### Added

- `markup-values` rule: hand-written values in components and markup (`.tsx`, `.jsx`, `.html`, `.vue`, `.svelte`, `.astro`): Tailwind arbitrary classes and inline styles, with the token or Tailwind v4 utility to use instead.
- Tailwind v4 theme variables are read from the CSS file that holds `@theme`.
- The hook checks components as well as stylesheets.
- `init` writes `tokenrails check --hook` when Tokenrails is installed or linked, `npx tokenrails check --hook` otherwise.
- `--version`.
- `examples/demo`: a before-and-after test for running the same task with and without Tokenrails.

### Changed

- Token suggestions live in one place (`src/core/suggest.ts`) and understand Tailwind v4 names (`color-*`, `spacing-*`, `font-weight-*`).
- Each rule declares the files it reads.

## [0.1.0] - 2026-12-17

### Added

- `tokenrails check`: `raw-values` and `undefined-variable` rules, with suggestions from the token family the property needs.
- `tokenrails check --hook`: reads a Claude Code `PostToolUse` event, checks only the edited stylesheet, and reports to the agent with exit code 2.
- `tokenrails init`: `.tokenrails.json`, the Claude Code skill and the hook; safe to run twice.
- `tokenrails tokens`: lists tokens and the ones without a usage note.
- Adapters: Claude Design System, W3C DTCG and CSS custom properties.
