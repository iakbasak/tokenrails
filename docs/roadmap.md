[← Tokenrails](../README.md)

# Roadmap

Done: Tailwind v3 and v4, shadcn/ui, the Design Tokens 2025.10 format, component guideline checks, Claude Code and Codex, the GitHub Action.

Next is **Cursor**: the same check on each edit as in Claude Code and Codex.

Planned after that, in no fixed order and without dates:

- **Figma variables** as a token source.
- **A living style guide**, generated from your tokens and component guidelines.

Need one of these, or something else? [Open an issue](https://github.com/iakbasak/tokenrails/issues).

## How it is built

Three layers, each a set of small modules, so a new source, rule or agent never touches the core:

- **Adapters** (`src/adapters`) read tokens from a source into one model.
- **Rules** (`src/rules`) check stylesheets and components against that model and your component guidelines.
- **Agent connections** (`plugins/tokenrails`, `tokenrails init`) put the rules in front of the agent, with a skill and hooks for Claude Code and Codex.
