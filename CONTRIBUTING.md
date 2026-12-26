# Contributing

Thanks for helping. Tokenrails is small on purpose: three layers, each a set of independent modules.

- **A new token source** is one file in `src/adapters/` implementing `Adapter` (`accepts`, `read`), added to the list in `src/adapters/index.ts`, with a test in `tests/adapters.test.ts`.
- **A new rule** is one file in `src/rules/` implementing `Rule` (`id`, `description`, `check`), added to `src/rules/index.ts`, with a fixture and a test in `tests/rules.test.ts`. A rule must say what to use instead whenever it can.
- **A new agent** is a rule file or hook written by `tokenrails init`, and a section in `plugins/tokenrails/skills/tokenrails/SKILL.md` if the instructions differ.
- **The Claude Code plugin** is `plugins/tokenrails`, listed in `.claude-plugin/marketplace.json`. Its hook, `hooks/check.mjs`, pins the npm release it runs. On a release, set the same version in `package.json`, `plugins/tokenrails/.claude-plugin/plugin.json` and that pin, then run `node scripts/directory-plugin.mjs`; `tests/plugin.test.ts` fails until they match.
- **The directory edition** is `plugins/tokenrails-directory`, the folder submitted to Anthropic's plugin directory, which takes hooks and scripts only from Verified organizations. It is the skill alone. `node scripts/directory-plugin.mjs` copies the full plugin's skill into it, keeping its own `## Checking` section, pins every `npx tokenrails` in its skill and README to the release, and sets its version; after any change to the skill, run it. `npx @anthropic-ai/claude-code plugin validate --strict .` checks the plugin and the marketplace.

Before a pull request:

```bash
nvm use
npm ci
npm run check   # lint, formatting, build, tests
```

Keep messages plain and specific: say what was found, where, and what to use instead.
