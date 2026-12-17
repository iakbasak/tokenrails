# Contributing

Thanks for helping. Tokenrails is small on purpose: three layers, each a set of independent modules.

- **A new token source** is one file in `src/adapters/` implementing `Adapter` (`accepts`, `read`), added to the list in `src/adapters/index.ts`, with a test in `tests/adapters.test.ts`.
- **A new rule** is one file in `src/rules/` implementing `Rule` (`id`, `description`, `check`), added to `src/rules/index.ts`, with a fixture and a test in `tests/rules.test.ts`. A rule must say what to use instead whenever it can.
- **A new agent** is a rule file or hook written by `tokenrails init`, and a section in `skill/SKILL.md` if the instructions differ.

Before a pull request:

```bash
nvm use
npm ci
npm run check   # lint, formatting, build, tests
```

Keep messages plain and specific: say what was found, where, and what to use instead.
