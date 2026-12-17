# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-17

### Added

- `tokenrails check`: `raw-values` and `undefined-variable` rules, with suggestions from the token family the property needs.
- `tokenrails check --hook`: reads a Claude Code `PostToolUse` event, checks only the edited stylesheet, and reports to the agent with exit code 2.
- `tokenrails init`: `.tokenrails.json`, the Claude Code skill and the hook; safe to run twice.
- `tokenrails tokens`: lists tokens and the ones without a usage note.
- Adapters: Claude Design System, W3C DTCG and CSS custom properties.
