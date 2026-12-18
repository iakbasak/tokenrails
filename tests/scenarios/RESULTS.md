# Scenario results

Written by `tests/scenarios.test.ts`. Planted: values a good check reports. Right: reported with the right fix (or reported, where any report is right).

| Scenario | Planted | Right | Caught, no fix | Caught, wrong fix | Missed | False alarms |
|---|---|---|---|---|---|---|
| css | 22 | 10 | 10 | 0 | 2 | 0 |
| css-in-js | 6 | 1 | 0 | 0 | 5 | 0 |
| legacy | 5 | 4 | 0 | 0 | 1 | 0 |
| tailwind-v3 | 11 | 5 | 3 | 0 | 3 | 0 |
| tailwind-v4 | 7 | 3 | 2 | 0 | 2 | 0 |
| themes | 4 | 0 | 4 | 0 | 0 | 0 |
| **Total** | 55 | 23 | 19 | 0 | 13 | 0 |

## Not right yet

### css

- `src/app.css:5` caught, no fix: expected var(--surface), got #fff
- `src/app.css:6` caught, no fix: expected var(--surface), got rgb(
- `src/app.css:7` caught, no fix: expected var(--surface), got white
- `src/app.css:8` caught, no fix: expected var(--brand), got #7a3e1e
- `src/app.css:9` caught, no fix: expected var(--space-4), got 15px
- `src/app.css:10` caught, no fix: expected var(--space-2) | var(--space-3), got 10px
- `src/app.css:11` caught, no fix: expected var(--space-4), got 1rem
- `src/app.css:12` caught, no fix: expected var(--text-md), got 1rem
- `src/app.css:13` caught, no fix: expected var(--duration-fast), got 0.15s
- `src/app.css:15` missed: expected var(--weight-bold)
- `src/app.css:16` missed: expected var(--z-overlay)
- `src/app.css:19` caught, no fix: expected var(--shadow-card), got rgba(; 1px; 3px

### css-in-js

- `src/Button.tsx:4` missed: expected var(--space-4)
- `src/Button.tsx:5` missed: expected var(--brand)
- `src/Button.tsx:7` missed: expected var(--radius-pill)
- `src/Button.tsx:11` missed: expected var(--danger)
- `src/Button.tsx:16` missed: expected var(--space-6)

### legacy

- `src/Old.tsx:4` missed: expected flag

### tailwind-v3

- `src/Card.tsx:8` caught, no fix: expected p-4, got p-[15px]
- `src/Card.tsx:9` caught, no fix: expected mt-4, got mt-[1rem]
- `src/Card.tsx:10` caught, no fix: expected text-surface, got text-[#fff]
- `src/Card.tsx:11` missed: expected flag
- `src/Card.tsx:12` missed: expected flag
- `src/Card.tsx:13` missed: expected p-4

### tailwind-v4

- `src/Card.tsx:7` caught, no fix: expected p-4, got p-[1rem]
- `src/Card.tsx:9` missed: expected bg-brand
- `src/Card.tsx:10` caught, no fix: expected border-brand, got border-[#7a3e1e]
- `src/Card.tsx:11` missed: expected flag

### themes

- `src/theme.css:3` caught, no fix: expected var(--surface), got #1c1410
- `src/theme.css:4` caught, no fix: expected var(--line), got #3a2c22
- `src/theme.css:6` caught, no fix: expected var(--brand), got #e0a47c
- `src/theme.css:8` caught, no fix: expected var(--danger), got #f97066
