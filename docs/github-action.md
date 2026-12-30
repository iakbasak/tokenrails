[← Tokenrails](../README.md)

# In pull requests: GitHub Action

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
