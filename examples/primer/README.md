# Harbor (Tokenrails Primer example)

A made-up package registry built on a real design system: [Primer](https://primer.style), GitHub's open-source design system (MIT). `design/primer.css` is Primer Primitives 11.10.1 (light theme) concatenated verbatim from `@primer/primitives/dist/css`: 1,186 tokens, with Primer's own usage notes. `design/components.json` lists the Primer React 38.50.0 components the app uses, with usage notes taken from Primer's docs. The app imports `design/primer.css` itself, so a token added there works on the page.

It is used to measure Tokenrails on a design system we didn't write. The task is in `TASK.md`; the protocol is in `PROTOCOL.md`.

```bash
npm install
npm run dev
```
