# Scenario results

Written by `tests/scenarios.test.ts`. Planted: values a good check reports. Right: reported with the right fix (or reported, where any report is right).

| Scenario | Planted | Right | Caught, no fix | Caught, wrong fix | Missed | False alarms |
|---|---|---|---|---|---|---|
| css | 27 | 27 | 0 | 0 | 0 | 0 |
| css-in-js | 6 | 5 | 0 | 0 | 1 | 0 |
| legacy | 5 | 5 | 0 | 0 | 0 | 0 |
| tailwind-v3 | 11 | 10 | 0 | 0 | 1 | 0 |
| tailwind-v4 | 6 | 6 | 0 | 0 | 0 | 0 |
| themes | 4 | 4 | 0 | 0 | 0 | 0 |
| **Total** | 59 | 57 | 0 | 0 | 2 | 0 |

## Not right yet

### css-in-js

- `src/Button.tsx:16` missed: expected var(--space-6)

### tailwind-v3

- `src/Card.tsx:12` missed: expected flag
