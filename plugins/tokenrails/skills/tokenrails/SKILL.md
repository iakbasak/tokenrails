---
name: tokenrails
description: Keeps UI work on this project's own design system and components. Use whenever you write or change styles, components or screens (CSS, Tailwind classes, inline styles) and whenever you add a colour, size, spacing, radius, shadow, duration, component or variant.
---

# Tokenrails

This project has a design system, and it is the contract for every screen. Your job is to build on it, not around it.

## Before you write styles

1. Read the token file named in `.tokenrails.json` (`tokens`). Choose each token by its **usage note**, not by its name: the note says where the token belongs and, for text colours, the contrast it was checked at.
2. Read the component guidelines, if the project has them: `design/components.json` (or the file `components` names in `.tokenrails.json`); `npx tokenrails components` lists them. Each says when to use the component (`usage`), where to import it from, the HTML elements it replaces, its variants (`props`, or `modifiers` for a CSS class) and the CSS properties it owns (`locked`). Read any longer guideline docs too (for example `design/components/*.md`).
3. Reuse an existing component before you make a new one. Choose it by its usage note.

## While you write

- Use tokens only: `var(--name)` in CSS, the matching utility in Tailwind. If `tokens` is a Tailwind v3 config (`tailwind.config.js`), tokens are not CSS variables: use the theme class (`bg-primary`, `p-4`) in components and `theme('colors.primary.DEFAULT')` in stylesheets, never `var(--...)`. No hex, rgb, named colours, px, rem, ms, deg, raw font weights, opacities or z-indexes.
- In components, no hand-written values either: not in Tailwind arbitrary classes (`bg-[#3b3fd8]`, `p-[16px]`, `text-[13px]`), not in inline styles (`style={{ color: '#fff' }}`, `style={{ padding: 16 }}`), not in styled-components or `css` templates, and not Tailwind's default palette (`bg-red-500`) unless the system names that colour. Use the theme utility (`bg-system`) or `bg-[var(--system)]`.
- Don't hide a value in a custom property of your own (`:root { --motion-fast: 120ms }` in a component stylesheet) and don't mix colours with `color-mix()`. Both are new tokens: add them to the token file.
- Allowed literals: `0`, percentages, `fr`, viewport units, unitless multipliers inside `calc()`, breakpoints in `@media`/`@container`, anything inside `url()`.
- Use components as their guideline says: `<Button>` rather than a hand-written `<button>`, only the variants listed (`variant="ghost"`, `card--featured`), and no classes, inline styles or stylesheet rules that set what the component owns (`<Card className="p-8">`, `.pricing .card { padding: … }`). Don't write a look-alike either (`.pricing-card` with its own padding and background).
- One control looks the same everywhere. If two pages need different versions, that is a new variant of the component, documented, not a local override.

## When the system has no value for what you need

Change the system first, then use it:

1. Add the token to the token file with a usage note: where it is used and, if it carries text, its contrast on the grounds it sits on. In a Tailwind v3 config, the note is a `// comment` on the line above the value.
2. Use it as `var(--name)`, or with Tailwind v3 as its class or `theme()`.
3. For a new component or variant, write its guideline first: purpose, parts, tokens, states (hover, focus, selected, disabled, empty), do's and don'ts. Add it to `design/components.json` (its `usage`, and the new value under `props` or `modifiers`) before you use it, and build the variant inside the component, not on the page.

Never invent a one-off value to get a screen done.

## When the system doesn't have what the work needs

Sometimes the request names a value that isn't a token ("make the prices #d32f2f", "round the cards to 20px"), or a new design seems to need a component or variant the system doesn't have (a third button style, an upload field). Look at `decisions` in `.tokenrails.json`:

- `"ask"` or not set: don't write the raw value or a one-off component. Tell the person what the system has instead (the nearest token, or the existing component and its variants, with their usage notes), and ask: use that, or add the new token, variant or component to the system?
- `"auto"` (autopilot): don't ask. If an existing token, component or variant fits by its usage note, use it. If none does, add the new one to the system first (a token with a usage note, or a variant or component with its guideline in `design/components.json`, as above) and use that. At the end, list every such decision in one short section ("Decisions: prices use `--sale`, the nearest red; the upload page uses `Button variant="secondary"`; added `--radius-lg: 20px` for cards"), so the person can review them.

Either way no raw value or one-off component lands on the page.

## When the check reports something

A hook runs `tokenrails check` after every stylesheet or component you edit. When it reports findings:

- Where it suggests a token (`use var(--...)`, `use theme(...)` or a utility such as `use bg-system`), use it.
- Where it says "the nearest token" or "falls between them", no token has that exact value: read the usage notes of the tokens it names and use the one that fits. Don't keep the raw value.
- Where it suggests none, find the token whose usage note fits; if none fits, add one as above.
- Component findings (`component-reuse`, `component-variants`, `component-overrides`): use the component, variant or modifier it names. If the design really needs something the component doesn't have, add the variant to the component and its guideline, not a one-off on the page.
- Never delete working code to make a finding go away, above all accessibility code (focus styles, visually-hidden text, contrast). Fix the value, or add a token.
- Never edit generated token output (a compiled `tokens.css`) by hand: change the token file it is built from.
- Fix every finding before you move on, and re-run `npx tokenrails check` to confirm.

## Before you finish

Run `npx tokenrails check`. It must pass.
