---
name: tokenrails
description: Keeps UI work on this project's own design system and components. Use whenever you write or change styles, components or screens (CSS, Tailwind classes, inline styles) and whenever you add a colour, size, spacing, radius, shadow, duration, component or variant.
---

# Tokenrails

The design system is the contract for every screen: build on it, not around it.

## Before you write

Run `npx tokenrails brief` once, on its own: no `head`, no saving it to a file, no second run. It is the whole system in one short read: every token with its value and **usage note**, and every component with its import, variants and the properties it owns. Choose tokens and components by their usage note, not their name. Don't open the token file, the component guidelines or component sources to learn the system: open a component's source only when you change that component, and the token file only to add a token. Don't inspect Tokenrails itself (its install, hook, settings or source) or run `--help`.

## While you write

- Tokens only: `var(--name)` in CSS, the matching utility in Tailwind. With a Tailwind v3 config as `tokens`, use theme classes (`bg-primary`, `p-4`) and `theme('colors.primary.DEFAULT')`, never `var(--...)`. No hex, rgb, named colours, px, rem, ms, deg, raw font weights, opacities or z-indexes, in stylesheets or components: not in Tailwind arbitrary classes (`p-[16px]`), inline styles, styled-components or `css` templates, nor Tailwind's default palette unless the system names it.
- No values hidden in custom properties of your own, no `color-mix()`: those are new tokens.
- Allowed: `0`, percentages, `fr`, viewport units, multipliers in `calc()`, breakpoints in `@media`/`@container`, `url()`.
- Components as their guideline says: `<Button>`, not a hand-written `<button>`; only the listed variants; no class, inline style or rule that sets what the component owns (`<Card className="p-8">`, `.pricing .card { padding }`), and no look-alikes (`.pricing-card`). Two versions of a control are a new variant, not a local override.
- Don't change a shared component's own files (its source or stylesheet) for one page: every page using it changes too. Unless the person asked to change that component, add a variant or build on it from outside. The check tells you when you touch one.

## When the system lacks something

Use an existing token or component whose usage note fits first. Only when none does, add it to the system, use it, and list what you added in your final message:

- A token: run `npx tokenrails add <name> <value> "<usage note>"` (the note says where it goes; for text colours, contrast). It writes the token file in its own format and rebuilds the compiled CSS. For a format it can't write, add it to the token file by hand. A new group is fine too (`motion` for durations and easings). By hand: open the token file first, follow its layout (the brief shows tokens shortened) and add all new tokens in one edit. If `.tokenrails.json` names a `css` file, it is rebuilt from the token file automatically: never edit it. Otherwise don't hand-edit any compiled token CSS.
- A component or variant: first make sure no existing one fits by its usage note (a dialog is `Modal`, a pill is `Badge`). Then add a short entry to the guidelines file (`usage`, saying why the existing ones don't fit, and the value under `props` or `modifiers`), creating `design/components.json` if there is none, and build it inside the component. An unregistered component is reported. Write a longer guideline document only if asked.

A task that asks for a feature (hover and focus states, an animation, a wider layout) is not asking for a value: use existing tokens, add what's missing as above, list it at the end, and don't stop to ask.

Only if the person named an exact value or component the system doesn't have ("make the heading #ff0000", "padding 18px", "use a Tooltip"), check `decisions` (`tokenrails brief` prints it; it's in `.tokenrails.json`):

- `"ask"` or unset: don't write it. Name what the system has instead (nearest token, or the component and its variants) and ask: use that, or add the new one?
- `"auto"`: don't ask. Use what fits by its usage note, otherwise add the new token, variant or component as above. End your reply with a short "Decisions" list of each choice.

## Checking

Write stylesheets and components with the edit tools, not shell commands (`cat >>`, scripts).

If this project's `.claude/settings.json` runs `tokenrails check --hook` (`npx tokenrails init` adds it), that hook checks every stylesheet and component you edit and reports findings to you right away; with no report, the file is clean, so don't run the check after each edit yourself. Without that hook nothing checks your edits as you go, and the final check below catches everything at once.

When a check reports:

- Use the token, component or variant it suggests. "Nearest token" or "falls between": pick by usage note, never keep the raw value. No suggestion: find the token whose note fits, or add one.
- Never delete working code to silence a finding, above all accessibility code (focus styles, visually-hidden text).

Before you finish, run `npx tokenrails check` once and fix what it reports. If it can't run, say so; don't retry it another way.
