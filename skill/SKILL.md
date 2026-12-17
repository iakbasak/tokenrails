---
name: tokenrails
description: Keeps UI work on this project's own design system. Use whenever you write or change styles, components or screens (CSS, Tailwind classes, inline styles) and whenever you add a colour, size, spacing, radius, shadow, duration or component.
---

# Tokenrails

This project has a design system, and it is the contract for every screen. Your job is to build on it, not around it.

## Before you write styles

1. Read the token file named in `.tokenrails.json` (`tokens`). Choose each token by its **usage note**, not by its name: the note says where the token belongs and, for text colours, the contrast it was checked at.
2. If the project has component guidelines (for example `design/components/*.md`), read the one for the component you are touching. Reuse an existing component before you make a new one.

## While you write

- Use tokens only: `var(--name)` in CSS, the matching utility in Tailwind. If `tokens` is a Tailwind v3 config (`tailwind.config.js`), tokens are not CSS variables: use the theme class (`bg-primary`, `p-4`) in components and `theme('colors.primary.DEFAULT')` in stylesheets, never `var(--...)`. No hex, rgb, named colours, px, rem, ms, deg, raw font weights, opacities or z-indexes.
- In components, no hand-written values either: not in Tailwind arbitrary classes (`bg-[#3b3fd8]`, `p-[16px]`, `text-[13px]`) and not in inline styles (`style={{ color: '#fff' }}`). Use the theme utility (`bg-system`) or `bg-[var(--system)]`.
- Don't hide a value in a custom property of your own (`:root { --motion-fast: 120ms }` in a component stylesheet) and don't mix colours with `color-mix()`. Both are new tokens: add them to the token file.
- Allowed literals: `0`, percentages, `fr`, viewport units, unitless multipliers inside `calc()`, breakpoints in `@media`/`@container`, anything inside `url()`.
- One control looks the same everywhere. If two pages need different versions, that is a new variant of the component, documented, not a local override.

## When the system has no value for what you need

Change the system first, then use it:

1. Add the token to the token file with a usage note: where it is used and, if it carries text, its contrast on the grounds it sits on. In a Tailwind v3 config, the note is a `// comment` on the line above the value.
2. Use it as `var(--name)`, or with Tailwind v3 as its class or `theme()`.
3. For a new component, write its guideline first: purpose, parts, tokens, states (hover, focus, selected, disabled, empty), do's and don'ts.

Never invent a one-off value to get a screen done.

## When the check reports something

A hook runs `tokenrails check` after every stylesheet or component you edit. When it reports findings:

- Where it suggests a token (`use var(--...)`, `use theme(...)` or a utility such as `use bg-system`), use it.
- Where it suggests none, find the token whose usage note fits; if none fits, add one as above.
- Fix every finding before you move on, and re-run `npx tokenrails check` to confirm.

## Before you finish

Run `npx tokenrails check`. It must pass.
