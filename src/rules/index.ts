import type { Rule } from '../core/types.js'
import { localTokens } from './local-tokens.js'
import { markupValues } from './markup-values.js'
import { rawValues } from './raw-values.js'
import { undefinedVariable } from './undefined-variable.js'

/** Every stylesheet rule. A new check is one more rule here; adapters and agents don't change. */
export const rules: Rule[] = [rawValues, localTokens, undefinedVariable, markupValues]
export { missingUsage } from './missing-usage.js'
