import type { Rule } from '../core/types.js'
import { componentOverrides } from './component-overrides.js'
import { componentRegistry } from './component-registry.js'
import { componentReuse } from './component-reuse.js'
import { componentVariants } from './component-variants.js'
import { cssInJs } from './css-in-js.js'
import { localTokens } from './local-tokens.js'
import { markupValues } from './markup-values.js'
import { objectStyles } from './object-styles.js'
import { rawValues } from './raw-values.js'
import { undefinedVariable } from './undefined-variable.js'

/** Every rule. A new check is one more rule here; adapters and agents don't change. */
export const rules: Rule[] = [
  rawValues,
  localTokens,
  undefinedVariable,
  cssInJs,
  objectStyles,
  markupValues,
  componentReuse,
  componentRegistry,
  componentVariants,
  componentOverrides,
]
export { missingUsage } from './missing-usage.js'
