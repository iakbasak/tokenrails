#!/bin/sh
# Tokenrails plugin hook: after Claude edits a file, check it against the project's design system.
# Exit code 2 sends the findings back to Claude, which fixes them in the same turn.
#
# It does nothing in a project without .tokenrails.json, and nothing when the project's own
# .claude/settings.json already runs the same check (added by `tokenrails init`).
# It runs the project's own Tokenrails when it is installed, and otherwise the release pinned below
# through npx (downloaded from npm once, then cached).

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f .tokenrails.json ] || exit 0
if [ -f .claude/settings.json ] && grep -q 'tokenrails check --hook' .claude/settings.json; then exit 0; fi

if [ -x node_modules/.bin/tokenrails ]; then
  exec node_modules/.bin/tokenrails check --hook
fi
exec npx --yes tokenrails@0.4.0 check --hook
